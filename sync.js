#!/usr/bin/env node
// Fills data/inbox with your Claude chats as markdown.
//   node sync.js                      one-time sync of Claude Code sessions (~/.claude/projects)
//   node sync.js --watch              keep syncing Claude Code sessions every 60s
//   node sync.js --export file.json   import conversations.json from a claude.ai data export
// Re-running is safe: chats are tracked in data/.synced.json and updated in place,
// even after you flag them and they move into a project's chats/ folder.
const fs = require('fs'), path = require('path'), os = require('os');

const ROOT = path.join(__dirname, 'data');
const INBOX = path.join(ROOT, 'inbox'), PROJ = path.join(ROOT, 'projects');
const STATE = path.join(ROOT, '.synced.json');
fs.mkdirSync(INBOX, { recursive: true });
fs.mkdirSync(PROJ, { recursive: true });
const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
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
  state[key] = { name, v: version };
  return true;
}

function syncCode() {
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
      const first = msgs.find(m => m[0] === 'User' && !m[1].startsWith('<'));
      const title = (first ? first[1] : f).replace(/\s+/g, ' ').slice(0, 70);
      if (put(key, mtime, title, `_Claude Code · ${dir}_\n\n` + msgs.map(([r, t]) => `**${r}:**\n${t}`).join('\n\n'))) n++;
    }
  }
  return n;
}

function syncExport(file) {
  const convos = JSON.parse(fs.readFileSync(file, 'utf8'));
  let n = 0;
  for (const c of convos) {
    const body = (c.chat_messages || [])
      .map(m => `**${m.sender === 'human' ? 'User' : 'Claude'}:**\n${m.text || text(m.content)}`).join('\n\n');
    if (put('web:' + c.uuid, c.updated_at || c.created_at, c.name || 'Untitled chat',
      `_claude.ai · ${c.created_at}_\n\n` + body)) n++;
  }
  return n;
}

const a = process.argv.slice(2);
if (a[0] === '--export') {
  if (!a[1]) { console.error('Usage: node sync.js --export conversations.json'); process.exit(1); }
  console.log(`Imported ${syncExport(a[1])} claude.ai chats`);
  saveState();
} else {
  console.log(`Synced ${syncCode()} Claude Code sessions`);
  saveState();
  if (a[0] === '--watch') {
    console.log('Watching every 60s...');
    setInterval(() => { const n = syncCode(); saveState(); if (n) console.log(`Synced ${n} sessions`); }, 60000);
  }
}
