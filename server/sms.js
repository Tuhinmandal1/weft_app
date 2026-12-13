// Sends the one-time code. With no SMS account set up the server runs in test
// mode: the code is printed in this window and returned to the app.
const sid = process.env.TWILIO_ACCOUNT_SID;
const auth = process.env.TWILIO_AUTH_TOKEN;
const from = process.env.TWILIO_FROM;
const live = !!(sid && auth && from);
const allowTestMode = process.env.ALLOW_TEST_MODE === '1' || process.env.ALLOW_TEST_MODE === 'true';

if (!live && process.env.NODE_ENV === 'production' && !allowTestMode) {
  console.error('Refusing to start in production without an SMS provider (set the TWILIO_* values or ALLOW_TEST_MODE=true).');
  process.exit(1);
}

async function send(phone, code) {
  if (!live) {
    console.log(`\n  [test mode] code for ${phone}: ${code}\n`);
    return;
  }
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${sid}:${auth}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      To: phone,
      From: from,
      Body: `${code} is your Weft code. It expires in 5 minutes. Do not share it with anyone.`,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error('SMS provider error ' + res.status);
}

module.exports = { send, testMode: !live };
