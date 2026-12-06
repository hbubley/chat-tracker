#!/usr/bin/env node
// Pulls your Claude chats into the Chat Tracker inbox as markdown.
// The server runs syncCode() automatically; you can also run it by hand:
//   node sync.js                      one-time sync of Claude Code sessions (~/.claude/projects)
//   node sync.js --export file.json   import conversations.json from a claude.ai data export
// Re-running is safe: chats are tracked in <folder>/.synced.json and updated in place,
// even after you flag them and they move into a project's chats/ folder.
const fs = require('fs'), path = require('path'), os = require('os');
const { getRoot, dirs } = require('./config');

// Module state for the current data folder; open(root) switches it.
let ROOT, INBOX, PROJ, STATE, state;
function open(root) {
  ({ ROOT, INBOX, PROJ } = dirs(root));
  STATE = path.join(ROOT, '.synced.json');
  fs.mkdirSync(INBOX, { recursive: true });
  fs.mkdirSync(PROJ, { recursive: true });
  try { state = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { state = {}; }
}
const saveState = () => fs.writeFileSync(STATE, JSON.stringify(state, null, 1));

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'untitled';
const text = c => typeof c === 'string' ? c
  : Array.isArray(c) ? c.filter(b => b && b.type === 'text').map(b => b.text).join('\n') : '';

function locate(name) {
  const f = name + '.md', inbox = path.join(INBOX, f);
  if (fs.existsSync(inbox)) return inbox;
  for (const p of fs.readdirSync(PROJ)) {
    const q = path.join(PROJ, p, 'chats', f);
    if (fs.existsSync(q)) return q;
  }
  return null;
}
function newName(title) {
  const used = new Set(Object.values(state).map(s => s.name));
  const base = slug(title); let n = base, i = 2;
  while (used.has(n) || locate(n)) n = `${base}-${i++}`;
  return n;
}
function put(key, version, title, body) {
  const s = state[key];
  if (s && s.v === version) return false;
  const name = s ? s.name : newName(title);
  const where = (s && locate(name)) || path.join(INBOX, name + '.md');
  fs.writeFileSync(where, `# ${title}\n\n${body}`);
  // Date the file by the conversation, not the sync, so the inbox sorts by when you chatted.
  const t = new Date(version);
  if (!isNaN(t)) fs.utimesSync(where, t, t);
  state[key] = { name, v: version };
  return true;
}

// Sync Claude Code sessions into `root`. Returns how many chats were added or updated.
function syncCode(root) {
  if (root) open(root);
  const base = path.join(os.homedir(), '.claude', 'projects');
  if (!fs.existsSync(base)) { console.log('No Claude Code sessions found at', base); return 0; }
  let n = 0;
  for (const dir of fs.readdirSync(base)) {
    const dp = path.join(base, dir);
    if (!fs.statSync(dp).isDirectory()) continue;
    for (const f of fs.readdirSync(dp).filter(f => f.endsWith('.jsonl'))) {
      const fp = path.join(dp, f), mtime = fs.statSync(fp).mtimeMs, key = `code:${dir}/${f}`;
      if (state[key] && state[key].v === mtime) continue;
      const msgs = [];
      for (const line of fs.readFileSync(fp, 'utf8').split('\n')) {
        if (!line.trim()) continue;
        try {
          const o = JSON.parse(line);
          if ((o.type === 'user' || o.type === 'assistant') && o.message) {
            const t = text(o.message.content).trim();
            if (t) msgs.push([o.type === 'user' ? 'User' : 'Claude', t]);
          }
        } catch {}
      }
      if (!msgs.length) continue;
      // Title from the first message you actually typed (skip injected skill/command/system text).
      const typed = t => !/^(<|Base directory for this skill|Caveat:|\[Request interrupted)/.test(t);
      const first = msgs.find(m => m[0] === 'User' && typed(m[1]));
      const title = (first ? first[1] : f).replace(/\s+/g, ' ').slice(0, 70);
      if (put(key, mtime, title, `_Claude Code · ${dir}_\n\n` + msgs.map(([r, t]) => `**${r}:**\n${t}`).join('\n\n'))) n++;
    }
  }
  if (n) saveState();
  return n;
}

function syncExport(file, root) {
  if (root) open(root);
  const convos = JSON.parse(fs.readFileSync(file, 'utf8'));
  let n = 0;
  for (const c of convos) {
    const body = (c.chat_messages || [])
      .map(m => `**${m.sender === 'human' ? 'User' : 'Claude'}:**\n${m.text || text(m.content)}`).join('\n\n');
    if (put('web:' + c.uuid, c.updated_at || c.created_at, c.name || 'Untitled chat',
      `_claude.ai · ${c.created_at}_\n\n` + body)) n++;
  }
  if (n) saveState();
  return n;
}

module.exports = { syncCode, syncExport };


if (require.main === module) {
  const root = getRoot();
  if (!root) { console.error('No data folder chosen yet. Open the app (npm run dev) and pick one first.'); process.exit(1); }
  const a = process.argv.slice(2);
  if (a[0] === '--export') {
    if (!a[1]) { console.error('Usage: node sync.js --export conversations.json'); process.exit(1); }
    console.log(`Imported ${syncExport(a[1], root)} claude.ai chats`);
  } else {
    console.log(`Synced ${syncCode(root)} Claude Code sessions`);
  }
}
