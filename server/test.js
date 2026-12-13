// End-to-end check of the whole flow against a throwaway server.
process.env.DATA_DIR = require('node:os').tmpdir() + '/weft-test-' + Date.now();
const assert = require('node:assert/strict');
const server = require('./server');

let base;
async function call(method, p, body, token) {
  const r = await fetch(base + p, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, ...j };
}
async function signup(name, phone, deviceId) {
  const o = await call('POST', '/auth/otp', { mode: 'signup', name, phone });
  assert.equal(o.status, 200);
  const v = await call('POST', '/auth/verify', { phone, code: o.devCode, deviceId, deviceName: name + "'s phone" });
  assert.equal(v.status, 200);
  return v;
}

server.listen(0, async () => {
  base = 'http://127.0.0.1:' + server.address().port;
  try {
    const A = await signup('Asha Rao', '9876543210', 'device-aaaaaaaa');
    const B = await signup('Ravi Kumar', '9123456780', 'device-bbbbbbbb');

    assert.equal((await call('POST', '/auth/otp', { mode: 'signup', name: 'Xavier', phone: '9876543210' })).error.code, 'account_exists');
    assert.equal((await call('POST', '/auth/otp', { mode: 'login', phone: '9000000000' })).error.code, 'no_account');
    assert.equal((await call('POST', '/auth/otp', { mode: 'signup', name: 'Bad', phone: '12345' })).error.code, 'bad_phone');

    const me = await call('GET', '/me', null, A.token);
    assert.equal(me.user.name, 'Asha Rao');
    assert.equal(me.connectionCount, 0);
    assert.equal((await call('GET', '/me')).status, 401);

    const renamed = await call('PATCH', '/me', { name: 'Asha R' }, A.token);
    assert.equal(renamed.user.name, 'Asha R');

    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    const ph = await call('PUT', '/me/photo', { image: png.toString('base64') }, A.token);
    assert.ok(ph.user.photoUrl);
    const img = await fetch(base + ph.user.photoUrl);
    assert.equal(img.status, 200);
    assert.equal((await call('PUT', '/me/photo', { image: Buffer.from('not an image').toString('base64') }, A.token)).error.code, 'photo_type');

    // pairing
    const code = await call('POST', '/connections/code', null, A.token);
    assert.match(code.code, /^\d{6}$/);
    assert.equal((await call('GET', '/connections/code', null, A.token)).status, 'waiting');
    assert.equal((await call('POST', '/connections/join', { code: code.code }, A.token)).error.code, 'own_code');
    assert.equal((await call('POST', '/connections/join', { code: '000000' }, B.token)).error.code, 'code_invalid');
    const joined = await call('POST', '/connections/join', { code: code.code }, B.token);
    assert.equal(joined.status, 200);
    assert.equal(joined.connection.peer.userName, 'Asha R');
    assert.equal((await call('POST', '/connections/join', { code: code.code }, B.token)).error.code, 'code_invalid');
    const poll = await call('GET', '/connections/code', null, A.token);
    assert.equal(poll.status, 'joined');
    assert.equal(poll.connection.peer.userName, 'Ravi Kumar');

    const la = await call('GET', '/connections', null, A.token);
    assert.equal(la.count, 1);
    const lb = await call('GET', '/connections', null, B.token);
    assert.equal(lb.count, 1);

    // already connected
    const code2 = await call('POST', '/connections/code', null, A.token);
    assert.equal((await call('POST', '/connections/join', { code: code2.code }, B.token)).error.code, 'already_connected');

    // otp protections
    const o = await call('POST', '/auth/otp', { mode: 'login', phone: '9876543210' });
    assert.equal((await call('POST', '/auth/otp', { mode: 'login', phone: '9876543210' })).error.code, 'too_soon');
    const wrong = o.devCode === '111111' ? '222222' : '111111';
    for (let i = 0; i < 5; i++) assert.equal((await call('POST', '/auth/verify', { phone: '9876543210', code: wrong, deviceId: 'device-aaaaaaaa' })).error.code, 'otp_wrong');
    assert.equal((await call('POST', '/auth/verify', { phone: '9876543210', code: o.devCode, deviceId: 'device-aaaaaaaa' })).error.code, 'too_many_attempts');

    // login on a second device, logout
    const server2 = server; // same
    const phone = '9876543210';
    const db = require('./store').db();
    delete db.otps['+91' + phone];
    const o2 = await call('POST', '/auth/otp', { mode: 'login', phone });
    const A2 = await call('POST', '/auth/verify', { phone, code: o2.devCode, deviceId: 'device-cccccccc', deviceName: 'Tablet' });
    assert.equal(A2.status, 200);
    assert.equal((await call('GET', '/connections', null, A2.token)).count, 0);
    assert.equal((await call('POST', '/auth/logout', null, A2.token)).ok, true);
    assert.equal((await call('GET', '/me', null, A2.token)).status, 401);

    // disconnect
    const dc = await call('DELETE', '/connections/' + la.connections[0].id, null, A.token);
    assert.equal(dc.ok, true);
    assert.equal((await call('GET', '/connections', null, B.token)).count, 0);

    // delete account
    assert.equal((await call('DELETE', '/me', null, A.token)).ok, true);
    assert.equal((await call('GET', '/me', null, A.token)).status, 401);
    console.log('server: all checks passed');
  } catch (e) {
    console.error('FAILED', e);
    process.exitCode = 1;
  }
  server.close();
  process.exit();
});
