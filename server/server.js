const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db, save, DIR, SECRET, id, sha } = require('./store');
const sms = require('./sms');

const PORT = process.env.PORT || 3000;
const OTP_TTL = 5 * 60 * 1000;
const RESEND_AFTER = 30 * 1000;
const CODE_TTL = 5 * 60 * 1000;
const ONLINE_WINDOW = 90 * 1000;
const MAX_BODY = 3 * 1024 * 1024;

class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const fail = (status, code, message) => {
  throw new ApiError(status, code, message);
};

/* ---------- small helpers ---------- */
const hits = new Map();
function limit(key, max, windowMs, message = 'Too many attempts. Please wait a little and try again.') {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= max) fail(429, 'rate_limited', message);
  recent.push(now);
  hits.set(key, recent);
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of hits) if (!v.some((t) => now - t < 3600000)) hits.delete(k);
  const d = db();
  for (const [k, o] of Object.entries(d.otps)) if (o.expiresAt < now) delete d.otps[k];
  for (const [k, c] of Object.entries(d.codes)) if (c.expiresAt < now - 600000) delete d.codes[k];
}, 60000).unref();

function normalizePhone(raw) {
  let n = String(raw || '').replace(/\D/g, '');
  if (n.length === 12 && n.startsWith('91')) n = n.slice(2);
  if (!/^[6-9]\d{9}$/.test(n)) fail(400, 'bad_phone', 'Enter a valid 10-digit mobile number.');
  return '+91' + n;
}
function cleanName(raw) {
  const n = String(raw || '').replace(/\s+/g, ' ').trim();
  if (n.length < 2 || n.length > 40) fail(400, 'bad_name', 'Enter your name, 2 to 40 characters.');
  return n;
}
const cleanDeviceName = (raw) => String(raw || 'My phone').replace(/\s+/g, ' ').trim().slice(0, 40) || 'My phone';
const hashOtp = (phone, code) => crypto.createHmac('sha256', SECRET).update(phone + ':' + code).digest();

const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  phone: u.phone,
  photoUrl: u.photoVersion ? `/avatars/${u.id}.jpg?v=${u.photoVersion}` : null,
  createdAt: u.createdAt,
});
const userByPhone = (phone) => Object.values(db().users).find((u) => u.phone === phone);

function peerSummary(conn, myDeviceId) {
  const d = db();
  const peerId = conn.a === myDeviceId ? conn.b : conn.a;
  const dev = d.devices[peerId];
  const user = dev && d.users[dev.userId];
  return {
    id: conn.id,
    createdAt: conn.createdAt,
    peer: {
      deviceId: peerId,
      deviceName: dev ? dev.name : 'Unknown phone',
      userName: user ? user.name : 'Unknown',
      photoUrl: user ? publicUser(user).photoUrl : null,
      lastSeen: dev ? dev.lastSeen : null,
      online: !!dev && Date.now() - dev.lastSeen < ONLINE_WINDOW,
    },
  };
}
const connectionsOf = (deviceId) =>
  Object.values(db().connections)
    .filter((c) => c.a === deviceId || c.b === deviceId)
    .sort((x, y) => y.createdAt - x.createdAt)
    .map((c) => peerSummary(c, deviceId));

function removeDeviceConnections(deviceId) {
  const d = db();
  for (const [k, c] of Object.entries(d.connections)) if (c.a === deviceId || c.b === deviceId) delete d.connections[k];
}
function removeUser(userId) {
  const d = db();
  for (const dev of Object.values(d.devices)) {
    if (dev.userId !== userId) continue;
    removeDeviceConnections(dev.id);
    delete d.devices[dev.id];
  }
  for (const [k, s] of Object.entries(d.sessions)) if (s.userId === userId) delete d.sessions[k];
  for (const [k, c] of Object.entries(d.codes)) if (c.userId === userId) delete d.codes[k];
  delete d.users[userId];
  fs.rm(path.join(DIR, 'avatars', userId + '.jpg'), { force: true }, () => {});
}

function authenticate(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  const session = m && db().sessions[sha(m[1])];
  const user = session && db().users[session.userId];
  const device = session && db().devices[session.deviceId];
  if (!session || !user || !device) fail(401, 'unauthorized', 'Please log in again.');
  if (Date.now() - device.lastSeen > 15000) {
    device.lastSeen = Date.now();
    save();
  }
  return { session, user, device, token: m[1] };
}

function imageType(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 4 && buf.readUInt32BE(0) === 0x89504e47) return 'image/png';
  return null;
}

/* ---------- routes ---------- */
const routes = [];
const route = (method, pattern, handler) => routes.push({ method, re: new RegExp('^' + pattern + '$'), handler });

route('GET', '/', async () => ({ ok: true, service: 'weft', testMode: sms.testMode }));
route('GET', '/health', async () => ({ ok: true, testMode: sms.testMode }));

// Step 1 of sign up or log in: send a code.
route('POST', '/auth/otp', async ({ body, ip }) => {
  const mode = body.mode === 'signup' ? 'signup' : 'login';
  const phone = normalizePhone(body.phone);
  limit('ip:' + ip, 30, 3600000);
  limit('phone:' + phone, 6, 3600000, 'Too many codes requested for this number. Try again in an hour.');

  const existing = userByPhone(phone);
  let name = null;
  if (mode === 'signup') {
    name = cleanName(body.name);
    if (existing) fail(409, 'account_exists', 'This number already has an account. Log in instead.');
  } else if (!existing) {
    fail(404, 'no_account', 'No account found for this number. Create one first.');
  }

  const prev = db().otps[phone];
  if (prev && Date.now() - prev.sentAt < RESEND_AFTER) {
    fail(429, 'too_soon', `Please wait ${Math.ceil((RESEND_AFTER - (Date.now() - prev.sentAt)) / 1000)} seconds before asking for a new code.`);
  }
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  try {
    await sms.send(phone, code);
  } catch (e) {
    console.error('SMS failed:', e.message);
    fail(502, 'sms_failed', 'We could not send the code. Please try again in a moment.');
  }
  db().otps[phone] = { hash: hashOtp(phone, code).toString('hex'), mode, name, expiresAt: Date.now() + OTP_TTL, sentAt: Date.now(), attempts: 0 };
  save();
  return { ok: true, resendIn: RESEND_AFTER / 1000, expiresIn: OTP_TTL / 1000, ...(sms.testMode ? { devCode: code } : {}) };
});

// Step 2: check the code and open a session for this phone.
route('POST', '/auth/verify', async ({ body }) => {
  const phone = normalizePhone(body.phone);
  const code = String(body.code || '');
  const deviceId = String(body.deviceId || '');
  if (!/^\d{6}$/.test(code)) fail(400, 'otp_wrong', 'Enter the 6-digit code.');
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(deviceId)) fail(400, 'bad_device', 'This phone could not be identified.');

  const rec = db().otps[phone];
  if (!rec || rec.expiresAt < Date.now()) fail(400, 'otp_expired', 'That code has expired. Ask for a new one.');
  if (rec.attempts >= 5) {
    delete db().otps[phone];
    save();
    fail(429, 'too_many_attempts', 'Too many wrong codes. Ask for a new one.');
  }
  const given = hashOtp(phone, code);
  const ok = crypto.timingSafeEqual(given, Buffer.from(rec.hash, 'hex'));
  if (!ok) {
    rec.attempts++;
    save();
    fail(400, 'otp_wrong', `That code is not right. ${5 - rec.attempts} ${5 - rec.attempts === 1 ? 'try' : 'tries'} left.`);
  }
  delete db().otps[phone];

  let user = userByPhone(phone);
  if (rec.mode === 'signup') {
    if (user) fail(409, 'account_exists', 'This number already has an account. Log in instead.');
    user = { id: id('usr'), name: rec.name, phone, createdAt: Date.now(), photoVersion: 0 };
    db().users[user.id] = user;
  } else if (!user) {
    fail(404, 'no_account', 'No account found for this number.');
  }

  let device = db().devices[deviceId];
  if (device && device.userId !== user.id) {
    // The phone now belongs to a different account, so its old links are removed.
    removeDeviceConnections(deviceId);
    for (const [k, s] of Object.entries(db().sessions)) if (s.deviceId === deviceId) delete db().sessions[k];
  }
  if (!device || device.userId !== user.id) {
    device = { id: deviceId, userId: user.id, name: cleanDeviceName(body.deviceName), createdAt: Date.now(), lastSeen: Date.now() };
    db().devices[deviceId] = device;
  }
  device.lastSeen = Date.now();

  for (const [k, s] of Object.entries(db().sessions)) if (s.deviceId === deviceId) delete db().sessions[k];
  const token = crypto.randomBytes(32).toString('base64url');
  db().sessions[sha(token)] = { userId: user.id, deviceId, createdAt: Date.now() };
  save();
  return { token, user: publicUser(user), device: { id: device.id, name: device.name } };
});

route('POST', '/auth/logout', async ({ req }) => {
  const a = authenticate(req);
  delete db().sessions[sha(a.token)];
  save();
  return { ok: true };
});

route('GET', '/me', async ({ req }) => {
  const a = authenticate(req);
  return { user: publicUser(a.user), device: { id: a.device.id, name: a.device.name }, connectionCount: connectionsOf(a.device.id).length };
});

route('PATCH', '/me', async ({ req, body }) => {
  const a = authenticate(req);
  a.user.name = cleanName(body.name);
  save();
  return { user: publicUser(a.user) };
});

route('PATCH', '/me/device', async ({ req, body }) => {
  const a = authenticate(req);
  a.device.name = cleanDeviceName(body.name);
  save();
  return { device: { id: a.device.id, name: a.device.name } };
});

route('PUT', '/me/photo', async ({ req, body }) => {
  const a = authenticate(req);
  const buf = Buffer.from(String(body.image || ''), 'base64');
  if (!buf.length || buf.length > 1.5 * 1024 * 1024) fail(413, 'photo_size', 'That picture is too large. Choose a smaller one.');
  if (!imageType(buf)) fail(400, 'photo_type', 'Choose a JPEG or PNG picture.');
  fs.writeFileSync(path.join(DIR, 'avatars', a.user.id + '.jpg'), buf);
  a.user.photoVersion = Date.now();
  save();
  return { user: publicUser(a.user) };
});

route('DELETE', '/me/photo', async ({ req }) => {
  const a = authenticate(req);
  fs.rmSync(path.join(DIR, 'avatars', a.user.id + '.jpg'), { force: true });
  a.user.photoVersion = 0;
  save();
  return { user: publicUser(a.user) };
});

route('DELETE', '/me', async ({ req }) => {
  const a = authenticate(req);
  removeUser(a.user.id);
  save();
  return { ok: true };
});

// Pairing. One phone shows a code, the other types it or scans the QR.
route('POST', '/connections/code', async ({ req }) => {
  const a = authenticate(req);
  limit('code:' + a.device.id, 12, 3600000);
  const d = db();
  for (const [k, c] of Object.entries(d.codes)) if (c.deviceId === a.device.id && !c.usedAt) delete d.codes[k];
  let code;
  do code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  while (d.codes[code] && d.codes[code].expiresAt > Date.now());
  d.codes[code] = { code, deviceId: a.device.id, userId: a.user.id, expiresAt: Date.now() + CODE_TTL, usedAt: null, connectionId: null };
  save();
  return { code, expiresAt: d.codes[code].expiresAt, ttl: CODE_TTL / 1000 };
});

route('GET', '/connections/code', async ({ req }) => {
  const a = authenticate(req);
  const mine = Object.values(db().codes)
    .filter((c) => c.deviceId === a.device.id)
    .sort((x, y) => y.expiresAt - x.expiresAt)[0];
  if (!mine) return { status: 'none' };
  if (mine.usedAt && Date.now() - mine.usedAt < 120000) {
    const conn = db().connections[mine.connectionId];
    return { status: 'joined', connection: conn ? peerSummary(conn, a.device.id) : null };
  }
  if (!mine.usedAt && mine.expiresAt > Date.now()) return { status: 'waiting', code: mine.code, expiresAt: mine.expiresAt };
  return { status: 'none' };
});

route('POST', '/connections/join', async ({ req, body }) => {
  const a = authenticate(req);
  limit('join:' + a.user.id, 10, 600000, 'Too many tries. Please wait a few minutes.');
  const code = String(body.code || '').replace(/\D/g, '');
  const rec = /^\d{6}$/.test(code) ? db().codes[code] : null;
  if (!rec || rec.usedAt || rec.expiresAt < Date.now()) {
    fail(400, 'code_invalid', 'That code is not valid. Check the digits or ask for a new code.');
  }
  if (rec.deviceId === a.device.id) fail(400, 'own_code', 'That is the code from this phone. Enter it on the other phone.');
  const dup = Object.values(db().connections).find(
    (c) => (c.a === rec.deviceId && c.b === a.device.id) || (c.b === rec.deviceId && c.a === a.device.id),
  );
  if (dup) {
    const peer = peerSummary(dup, a.device.id).peer;
    fail(409, 'already_connected', `You are already connected to ${peer.deviceName}.`);
  }
  const conn = { id: id('con'), a: rec.deviceId, b: a.device.id, createdAt: Date.now() };
  db().connections[conn.id] = conn;
  rec.usedAt = Date.now();
  rec.connectionId = conn.id;
  save();
  return { connection: peerSummary(conn, a.device.id) };
});

route('GET', '/connections', async ({ req }) => {
  const a = authenticate(req);
  const list = connectionsOf(a.device.id);
  return { count: list.length, connections: list };
});

route('DELETE', '/connections/([A-Za-z0-9_-]+)', async ({ req, params }) => {
  const a = authenticate(req);
  const c = db().connections[params[0]];
  if (!c || (c.a !== a.device.id && c.b !== a.device.id)) fail(404, 'not_found', 'This connection no longer exists.');
  delete db().connections[c.id];
  save();
  return { ok: true };
});

/* ---------- server ---------- */
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new ApiError(413, 'too_large', 'That is too large to send.'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')) || {});
      } catch {
        reject(new ApiError(400, 'bad_json', 'Bad request.'));
      }
    });
    req.on('error', reject);
  });
}

function clientIp(req) {
  const remote = req.socket.remoteAddress || '';
  const isProxy =
    process.env.TRUST_PROXY === '1' ||
    /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|::ffff:127\.)/.test(remote);
  if (isProxy) {
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
    const xri = req.headers['x-real-ip'];
    if (typeof xri === 'string' && xri.trim()) return xri.trim();
  }
  return remote;
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    return res.end();
  }
  const send = (status, body, headers = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...CORS, ...headers });
    res.end(JSON.stringify(body));
  };
  try {
    const url = new URL(req.url, 'http://x');
    const avatar = req.method === 'GET' && /^\/avatars\/(usr_[A-Za-z0-9_-]+)\.jpg$/.exec(url.pathname);
    if (avatar) {
      try {
        const buf = fs.readFileSync(path.join(DIR, 'avatars', avatar[1] + '.jpg'));
        res.writeHead(200, { 'Content-Type': imageType(buf) || 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable', ...CORS });
        return res.end(buf);
      } catch {
        return send(404, { error: { code: 'not_found', message: 'Not found' } });
      }
    }
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = r.re.exec(url.pathname);
      if (!m) continue;
      const body = req.method === 'GET' || req.method === 'DELETE' ? {} : await readBody(req);
      const out = await r.handler({ req, body, params: m.slice(1), ip: clientIp(req) });
      return send(200, out);
    }
    send(404, { error: { code: 'not_found', message: 'Not found' } });
  } catch (e) {
    if (e instanceof ApiError) return send(e.status, { error: { code: e.code, message: e.message } });
    console.error(e);
    send(500, { error: { code: 'server_error', message: 'Something went wrong. Please try again.' } });
  }
});

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Weft server on port ${PORT}${sms.testMode ? ' (test mode: codes are printed here)' : ''}`);
  });
}
module.exports = server;
