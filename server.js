#!/usr/bin/env node
// Chat Tracker API: your Claude chats land in an inbox as markdown; flag one and it becomes an idea.
// Run: node server.js  ->  http://localhost:8765   (Node 18+, no dependencies)
// Serves the built React UI from client/dist if present (npm run build).
// The data folder is chosen in the app on first launch (see config.js).
// Claude Code sessions are synced into the inbox automatically (see sync.js), and
// summaries / skills / plans are written by your installed `claude` CLI, using your normal login.
const http = require('http'), fs = require('fs'), path = require('path'), { execFile, spawn } = require('child_process');
const { getRoot, setRoot, dirs, expand, SUGGESTED } = require('./config');
const { syncCode } = require('./sync');

const DIST = path.join(__dirname, 'client', 'dist');
let ROOT = null, INBOX = null, PROJ = null;
function use(root) {
  ROOT = root;
  if (!root) { INBOX = PROJ = null; return; }
  ({ INBOX, PROJ } = dirs(root));
  [INBOX, PROJ].forEach(d => fs.mkdirSync(d, { recursive: true }));
  sync();
}

// Pull new or updated Claude Code sessions into the inbox.
let lastSync = null;
function sync() {
  if (!ROOT) return 0;
  try {
    const n = syncCode(ROOT);
    lastSync = Date.now();
    if (n) console.log(`Synced ${n} Claude Code session${n === 1 ? '' : 's'}`);
    return n;
  } catch (e) {
    console.error('Sync failed:', e.message);
    return 0;
  }
}
use(getRoot());
setInterval(sync, 60_000);

// Native folder picker (macOS). Resolves to a path, or null if cancelled.
const PICK_PROMPTS = {
  data: 'Choose where Chat Tracker keeps your chats',
  code: 'Choose the code folder for this project',
};
function pickFolder(purpose) {
  if (process.platform !== 'darwin') return Promise.reject(new Error('Browse is only available on macOS. Type a path instead.'));
  const script = `POSIX path of (choose folder with prompt "${PICK_PROMPTS[purpose] || PICK_PROMPTS.data}")`;
  return new Promise((ok, fail) => execFile('osascript', ['-e', script], (err, out) => {
    if (err) return /-128/.test(String(err.message)) ? ok(null) : fail(err);
    ok(out.trim().replace(/\/$/, '') || '/');
  }));
}

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'untitled';
const rd = p => fs.readFileSync(p, 'utf8');
const wr = (p, t) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); };
const uniq = (dir, name) => {
  const base = slug(name); let n = base, i = 2;
  while (fs.existsSync(path.join(dir, n + '.md'))) n = `${base}-${i++}`;
  return n;
};
const titleOf = (t, fb) => { const l = t.split('\n')[0]; return l.startsWith('# ') ? l.slice(2).trim() : fb; };

// First bytes of a file: enough for the "# Title" line without reading long chats in full.
function head(p) {
  const fd = fs.openSync(p, 'r'), buf = Buffer.alloc(400);
  try { return buf.toString('utf8', 0, fs.readSync(fd, buf, 0, 400, 0)); } finally { fs.closeSync(fd); }
}
function items(dir, withText) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.md'))
    .map(f => ({ f, m: fs.statSync(path.join(dir, f)).mtimeMs }))
    .sort((a, b) => b.m - a.m)
    .map(({ f, m }) => {
      const p = path.join(dir, f), t = withText ? rd(p) : head(p);
      const o = { id: f.slice(0, -3), title: titleOf(t, f.slice(0, -3)), updated: m };
      if (withText) o.text = t;
      return o;
    });
}
// An idea's folder can carry idea.json: { title, stage: 'idea' | 'project', codeDir, promoted }.
const humanize = s => { const t = s.replace(/[-_]+/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
const metaPath = id => path.join(PROJ, id, 'idea.json');
function meta(id) {
  let m = {};
  try { m = JSON.parse(rd(metaPath(id))); } catch {}
  return { title: m.title || humanize(id), stage: m.stage === 'project' ? 'project' : 'idea', codeDir: m.codeDir || null, ...m };
}
const saveMeta = (id, m) => wr(metaPath(id), JSON.stringify(m, null, 2) + '\n');
const ideaIds = () => fs.readdirSync(PROJ, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
function mustIdea(id) {
  if (!/^[\w-]+$/.test(id) || !fs.existsSync(path.join(PROJ, id))) throw new Error('That idea no longer exists.');
}
// Unique folder name for a new idea.
const uniqDir = (dir, name) => {
  const base = slug(name); let n = base, i = 2;
  while (fs.existsSync(path.join(dir, n))) n = `${base}-${i++}`;
  return n;
};

const idea = s => ({
  id: s,
  dir: path.join(PROJ, s),
  ...meta(s),
  chats: items(path.join(PROJ, s, 'chats'), true),
  context: items(path.join(PROJ, s, 'context'), true),
  outcomes: items(path.join(PROJ, s, 'outcomes'), true),
});

// Run your installed Claude Code CLI headlessly inside the idea's folder. It reads the chats and
// context itself (read-only tools), using whatever login, model and settings you use in the terminal.
function claude(prompt, cwd) {
  const args = ['-p', '--output-format', 'json', '--tools', 'Read,Glob,Grep',
    '--permission-mode', 'dontAsk', '--no-session-persistence'];
  if (process.env.CLAUDE_MODEL) args.push('--model', process.env.CLAUDE_MODEL);
  return new Promise((ok, fail) => {
    const child = spawn(process.env.CLAUDE_BIN || 'claude', args, { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = '';
    const timer = setTimeout(() => child.kill('SIGTERM'), 10 * 60_000);
    child.stdout.on('data', d => out += d);
    child.stderr.on('data', d => err += d);
    child.on('error', e => {
      clearTimeout(timer);
      fail(e.code === 'ENOENT'
        ? new Error('Claude Code CLI not found. Install it and run `claude` once to sign in.')
        : e);
    });
    child.on('close', code => {
      clearTimeout(timer);
      let r;
      try { r = JSON.parse(out); } catch {
        return fail(new Error((err || out || `claude exited with code ${code}`).trim().slice(0, 500)));
      }
      if (r.is_error || !r.result) return fail(new Error(String(r.result || r.error || 'Claude returned no output.').slice(0, 500)));
      ok(r.result.trim());
    });
    child.stdin.end(prompt);
  });
}

const PROMPTS = {
  summary: 'Write a holistic summary of this idea: the core concept, key decisions, open questions, and suggested next steps.',
  skill: 'Turn this idea into a reusable Claude skill. Output a complete SKILL.md with YAML frontmatter (name, description) followed by clear instructions.',
  plan: 'Write a concrete build plan for this idea: scope, milestones, and the first three actions.',
};

async function generate(s, kind) {
  const dir = path.join(PROJ, s), pr = idea(s);
  if (!pr.chats.length && !pr.context.length) throw new Error('Add a chat or some context first.');
  const out = await claude(
    `${PROMPTS[kind]}\n\n` +
    'Everything about this idea is in the current folder: conversations in chats/, notes and references in context/, ' +
    'and anything generated earlier in outcomes/. Read all of chats/ and context/ before writing. ' +
    'Reply with only the finished document in markdown, with no preamble.',
    dir
  );
  const d = new Date(), pad = n => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  wr(path.join(dir, 'outcomes', `${kind}-${stamp}.md`),
    `# ${kind[0].toUpperCase() + kind.slice(1)} · ${d.toLocaleString()}\n\n${out}`);
}

const send = (res, obj, code = 200, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type });
  res.end(typeof obj === 'string' || Buffer.isBuffer(obj) ? obj : JSON.stringify(obj));
};
const readBody = req => new Promise(ok => {
  let b = ''; req.on('data', c => b += c); req.on('end', () => ok(b ? JSON.parse(b) : {}));
});

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' };
function serveStatic(res, p) {
  if (!fs.existsSync(DIST)) {
    return send(res, 'UI not built. Run "npm run build" (or "npm run dev" and open http://localhost:5173).', 200, 'text/plain');
  }
  let file = path.join(DIST, path.normalize(p === '/' ? '/index.html' : p));
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  send(res, fs.readFileSync(file), 200, MIME[path.extname(file)] || 'application/octet-stream');
}

http.createServer(async (req, res) => {
  try {
    const p = req.url.split('?')[0]; let m;
    // Only this app (served from localhost) may make changes; blocks other sites posting to the local API.
    const origin = req.headers.origin;
    if (req.method !== 'GET' && origin && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return send(res, { error: 'forbidden' }, 403);
    }
    if (p === '/api/config') {
      if (req.method === 'POST') use(setRoot((await readBody(req)).root));
      return send(res, { root: ROOT, suggested: SUGGESTED });
    }
    if (p === '/api/pick-folder' && req.method === 'POST') return send(res, { path: await pickFolder((await readBody(req)).purpose) });
    if (p.startsWith('/api/') && !ROOT) return send(res, { error: 'No folder chosen yet.', needsSetup: true }, 409);

    if (req.method === 'GET') {
      if (p === '/api/state') {
        const ideas = ideaIds().map(id => {
          const m = meta(id);
          return { id, title: m.title, stage: m.stage, updated: fs.statSync(path.join(PROJ, id)).mtimeMs };
        }).sort((a, b) => a.title.localeCompare(b.title));
        return send(res, { inbox: items(INBOX), ideas, lastSync });
      }
      if ((m = p.match(/^\/api\/inbox\/([\w-]+)$/))) return send(res, { text: rd(path.join(INBOX, m[1] + '.md')) });
      if ((m = p.match(/^\/api\/idea\/([\w-]+)$/))) { mustIdea(m[1]); return send(res, idea(m[1])); }
      if (p.startsWith('/api/')) return send(res, { error: 'not found' }, 404);
      return serveStatic(res, p);
    }
    const d = await readBody(req);
    if (p === '/api/sync') return send(res, { synced: sync(), lastSync });
    if (p === '/api/chat') {
      wr(path.join(INBOX, uniq(INBOX, d.title) + '.md'), `# ${d.title}\n\n${d.text}`);
    } else if (p === '/api/flag') {
      // Move an inbox chat into an existing idea ({ into }) or a new one ({ name }, defaulting to the chat's title).
      if (!/^[\w-]+$/.test(d.id)) throw new Error('bad id');
      const src = path.join(INBOX, d.id + '.md');
      if (!fs.existsSync(src)) throw new Error('That chat is no longer in the inbox.');
      let target;
      if (d.into) {
        mustIdea(d.into);
        target = d.into;
      } else {
        const title = String(d.name || '').trim() || titleOf(head(src), humanize(d.id));
        target = uniqDir(PROJ, title);
        fs.mkdirSync(path.join(PROJ, target, 'context'), { recursive: true });
        saveMeta(target, { title, stage: 'idea', created: Date.now() });
      }
      const dst = path.join(PROJ, target, 'chats', d.id + '.md');
      if (fs.existsSync(dst)) throw new Error('That idea already has a chat with this name.');
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.renameSync(src, dst);
      return send(res, { ok: true, idea: target });
    } else if ((m = p.match(/^\/api\/idea\/([\w-]+)\/update$/))) {
      // Rename, promote to / demote from project, or set the project's code folder.
      mustIdea(m[1]);
      const cur = meta(m[1]);
      if (d.title !== undefined) {
        if (!String(d.title).trim()) throw new Error('Give it a name.');
        cur.title = String(d.title).trim();
      }
      if (d.stage !== undefined) {
        if (!['idea', 'project'].includes(d.stage)) throw new Error('bad stage');
        if (d.stage === 'project' && cur.stage !== 'project') cur.promoted = Date.now();
        cur.stage = d.stage;
      }
      if (d.codeDir !== undefined) {
        const dir = expand(d.codeDir);
        if (!dir) cur.codeDir = null;
        else {
          if (!path.isAbsolute(dir)) throw new Error('Use a full path for the code folder, like ~/Desktop/code/my-app.');
          if (fs.existsSync(dir) && !fs.statSync(dir).isDirectory()) throw new Error('That path is a file, not a folder.');
          fs.mkdirSync(dir, { recursive: true });
          cur.codeDir = path.resolve(dir);
        }
      }
      saveMeta(m[1], cur);
      return send(res, idea(m[1]));
    } else if ((m = p.match(/^\/api\/idea\/([\w-]+)\/add$/))) {
      mustIdea(m[1]);
      const sub = d.kind === 'chats' ? 'chats' : 'context', dir = path.join(PROJ, m[1], sub);
      wr(path.join(dir, uniq(dir, d.title) + '.md'), `# ${d.title}\n\n${d.text}`);
    } else if ((m = p.match(/^\/api\/idea\/([\w-]+)\/generate$/))) {
      mustIdea(m[1]);
      await generate(m[1], PROMPTS[d.kind] ? d.kind : 'summary');
    }
    send(res, { ok: true });
  } catch (e) {
    send(res, { error: e.message }, 500);
  }
}).listen(8765, '127.0.0.1', () => {
  console.log('Chat Tracker API -> http://localhost:8765');
  console.log(ROOT ? 'Data folder: ' + ROOT : 'No data folder yet: open the app to choose one.');
});
