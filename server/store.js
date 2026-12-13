// A small file-backed store so the server runs with nothing to install.
// It keeps everything in memory and writes db.json after each change.
// For real traffic, replace this one file with Postgres or SQLite.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const FILE = path.join(DIR, 'db.json');
fs.mkdirSync(path.join(DIR, 'avatars'), { recursive: true });

const empty = () => ({ users: {}, devices: {}, sessions: {}, otps: {}, codes: {}, connections: {} });
let db = empty();
try {
  db = { ...empty(), ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
} catch {
  /* first run */
}

let timer = null;
function flush() {
  clearTimeout(timer);
  timer = null;
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, FILE);
}
function save() {
  if (!timer) timer = setTimeout(flush, 40);
}
process.on('exit', () => timer && flush());
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(0));

function secret() {
  if (process.env.SERVER_SECRET) return process.env.SERVER_SECRET;
  const f = path.join(DIR, 'secret.key');
  try {
    return fs.readFileSync(f, 'utf8').trim();
  } catch {
    const s = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(f, s, { mode: 0o600 });
    return s;
  }
}

const id = (prefix) => prefix + '_' + crypto.randomBytes(9).toString('base64url');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

module.exports = { db: () => db, save, flush, DIR, SECRET: secret(), id, sha };
