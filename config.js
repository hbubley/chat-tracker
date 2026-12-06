// Where chats live. Chosen in the app on first launch and stored in ~/.chat-tracker/config.json.
// CHAT_TRACKER_DIR overrides it (handy for scripts and testing).
const fs = require('fs'), path = require('path'), os = require('os');

const CONFIG_DIR = path.join(os.homedir(), '.chat-tracker');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');
const SUGGESTED = path.join(os.homedir(), 'Documents', 'Chat Tracker');

const expand = p => {
  const t = String(p || '').trim();
  return t === '~' ? os.homedir() : t.startsWith('~/') ? path.join(os.homedir(), t.slice(2)) : t;
};

function readConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); } catch { return {}; }
}

// The configured root folder, or null if the user hasn't picked one yet.
function getRoot() {
  if (process.env.CHAT_TRACKER_DIR) return path.resolve(expand(process.env.CHAT_TRACKER_DIR));
  const { root } = readConfig();
  return root && fs.existsSync(root) ? root : null;
}

// Validate, create the folder layout, and save it as the root. Returns the absolute path.
function setRoot(input) {
  const p = expand(input);
  if (!p) throw new Error('Choose a folder.');
  if (!path.isAbsolute(p)) throw new Error('Use a full path, like ~/Documents/Chat Tracker.');
  const root = path.resolve(p);
  if (fs.existsSync(root) && !fs.statSync(root).isDirectory()) throw new Error('That path is a file, not a folder.');
  migrate(root);
  for (const d of ['inbox', 'projects']) fs.mkdirSync(path.join(root, d), { recursive: true });
  fs.accessSync(root, fs.constants.W_OK);
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify({ ...readConfig(), root }, null, 2));
  return root;
}

// Builds that briefly called projects "ideas" created ideas/; move it to projects/ once.
function migrate(root) {
  const from = path.join(root, 'ideas'), to = path.join(root, 'projects');
  if (fs.existsSync(from) && !fs.existsSync(to)) fs.renameSync(from, to);
}

// Paths inside a root.
const dirs = root => (migrate(root), {
  ROOT: root,
  INBOX: path.join(root, 'inbox'),
  PROJ: path.join(root, 'projects'),
});

module.exports = { getRoot, setRoot, dirs, SUGGESTED, CONFIG_FILE };
