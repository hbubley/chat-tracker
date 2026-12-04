#!/usr/bin/env node
// Chat Tracker API: chats live as markdown files in folders; flag one and it becomes a project.
// Run: node server.js  ->  http://localhost:8765   (Node 18+, no dependencies)
// Serves the built React UI from client/dist if present (npm run build).
// Optional: set ANTHROPIC_API_KEY to enable AI summaries / skill generation.
const http = require('http'), fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, 'data');
const INBOX = path.join(ROOT, 'inbox'), PROJ = path.join(ROOT, 'projects');
const DIST = path.join(__dirname, 'client', 'dist');
[INBOX, PROJ].forEach(d => fs.mkdirSync(d, { recursive: true }));

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'untitled';
const rd = p => fs.readFileSync(p, 'utf8');
const wr = (p, t) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); };
const uniq = (dir, name) => {
  const base = slug(name); let n = base, i = 2;
  while (fs.existsSync(path.join(dir, n + '.md'))) n = `${base}-${i++}`;
  return n;
};
const titleOf = (t, fb) => { const l = t.split('\n')[0]; return l.startsWith('# ') ? l.slice(2).trim() : fb; };

function items(dir, withText) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.md'))
    .map(f => ({ f, m: fs.statSync(path.join(dir, f)).mtimeMs }))
    .sort((a, b) => b.m - a.m)
    .map(({ f }) => {
      const t = rd(path.join(dir, f)), o = { id: f.slice(0, -3), title: titleOf(t, f.slice(0, -3)) };
      if (withText) o.text = t;
      return o;
    });
}
const project = s => ({
  id: s,
  chats: items(path.join(PROJ, s, 'chats'), true),
  context: items(path.join(PROJ, s, 'context'), true),
  outcomes: items(path.join(PROJ, s, 'outcomes'), true),
});

async function llm(prompt) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: process.env.CLAUDE_MODEL || 'claude-sonnet-5-5',
      max_tokens: 4000,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!r.ok) throw new Error(`Anthropic API ${r.status}: ${await r.text()}`);
  return (await r.json()).content.map(b => b.text || '').join('');
}

const PROMPTS = {
  summary: 'Write a holistic summary of this project: the core idea, key decisions, open questions, and suggested next steps.',
  skill: 'Turn this project into a reusable Claude skill. Output a complete SKILL.md with YAML frontmatter (name, description) followed by clear instructions.',
  plan: 'Write a concrete build plan for this project: scope, milestones, and first three actions.',
};

async function generate(s, kind) {
  const pr = project(s);
  const body = [...pr.context, ...pr.chats].map(i => i.text).join('\n\n---\n\n');
  let out = await llm(`${PROMPTS[kind]}\n\nProject material:\n\n${body}`);
  if (out === null) out = ('(Set ANTHROPIC_API_KEY for AI output. Raw material below.)\n\n' + body).slice(0, 6000);
  const d = new Date(), pad = n => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  wr(path.join(PROJ, s, 'outcomes', `${kind}-${stamp}.md`),
    `# ${kind[0].toUpperCase() + kind.slice(1)} ${d.toLocaleString()}\n\n${out}`);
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
    if (req.method === 'GET') {
      if (p === '/api/state') return send(res, { inbox: items(INBOX), projects: fs.readdirSync(PROJ).sort() });
      if ((m = p.match(/^\/api\/inbox\/([\w-]+)$/))) return send(res, { text: rd(path.join(INBOX, m[1] + '.md')) });
      if ((m = p.match(/^\/api\/project\/([\w-]+)$/))) return send(res, project(m[1]));
      if (p.startsWith('/api/')) return send(res, { error: 'not found' }, 404);
      return serveStatic(res, p);
    }
    const d = await readBody(req);
    if (p === '/api/chat') {
      wr(path.join(INBOX, uniq(INBOX, d.title) + '.md'), `# ${d.title}\n\n${d.text}`);
    } else if (p === '/api/flag') {
      if (!/^[\w-]+$/.test(d.id)) throw new Error('bad id');
      const dst = path.join(PROJ, d.id, 'chats', d.id + '.md');
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.renameSync(path.join(INBOX, d.id + '.md'), dst);
      fs.mkdirSync(path.join(PROJ, d.id, 'context'), { recursive: true });
    } else if ((m = p.match(/^\/api\/project\/([\w-]+)\/add$/))) {
      const sub = d.kind === 'chats' ? 'chats' : 'context', dir = path.join(PROJ, m[1], sub);
      wr(path.join(dir, uniq(dir, d.title) + '.md'), `# ${d.title}\n\n${d.text}`);
    } else if ((m = p.match(/^\/api\/project\/([\w-]+)\/generate$/))) {
      await generate(m[1], PROMPTS[d.kind] ? d.kind : 'summary');
    }
    send(res, { ok: true });
  } catch (e) {
    send(res, { error: e.message }, 500);
  }
}).listen(8765, '127.0.0.1', () => console.log('Chat Tracker API -> http://localhost:8765'));
