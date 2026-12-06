import { useCallback, useEffect, useState } from 'react';
import { get, post } from '../api.js';
import AddForm from './AddForm.jsx';
import Icon from './Icon.jsx';
import { alert, btn, btnPrimary, count, eyebrow, h1, page, pageHead, skeleton } from './ui.js';

// Single-quote a value for a POSIX shell.
const sh = s => `'${String(s).replace(/'/g, `'\\''`)}'`;

// The command that opens Claude Code in the project's code folder with the idea attached as context.
const startCommand = idea =>
  `cd ${sh(idea.codeDir)} && claude --add-dir ${sh(idea.dir)} ` +
  sh(`Read the plan, chats and context for "${idea.title}" in ${idea.dir}, then help me start building it.`);

function FolderField({ value, onChange, autoFocus }) {
  const [browsing, setBrowsing] = useState(false);
  const [error, setError] = useState(null);
  async function browse() {
    setBrowsing(true);
    setError(null);
    try {
      const { path } = await post('/api/pick-folder', { purpose: 'code' });
      if (path) onChange(path);
    } catch (e) {
      setError(e.message);
    } finally {
      setBrowsing(false);
    }
  }
  return (
    <>
      <div className="flex gap-2">
        <div className="flex flex-1 min-w-0 items-center gap-2 h-9 px-3 rounded-lg bg-bg border border-line-2 transition focus-within:border-accent/45 focus-within:ring-[3px] focus-within:ring-accent-soft">
          <Icon name="folder" className="text-fg-3" />
          <input
            autoFocus={autoFocus}
            spellCheck={false}
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder="~/Desktop/code/my-app"
            className="flex-1 min-w-0 bg-transparent outline-none font-mono text-[12.5px] placeholder:text-fg-3"
          />
        </div>
        <button type="button" className={btn + ' h-9'} onClick={browse} disabled={browsing}>
          {browsing ? 'Waiting…' : 'Browse…'}
        </button>
      </div>
      {error && <div className="mt-2 text-xs text-danger">{error}</div>}
    </>
  );
}

// Turns an idea into a project: optional code folder, optional build plan.
function PromotePanel({ idea, hasPlan, onPromote, onCancel }) {
  const [codeDir, setCodeDir] = useState(idea.codeDir || `~/Desktop/code/${idea.id}`);
  const [plan, setPlan] = useState(!hasPlan);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onPromote(codeDir.trim(), plan);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mb-6 rounded-xl border border-line-2 bg-surface shadow-card p-4 md:p-5">
      <div className="flex items-center gap-2 mb-1 font-medium"><Icon name="rocket" className="text-accent" /> Promote to project</div>
      <p className="mb-4 text-[13px] text-fg-2">
        Projects are ideas you're ready to build. Pick the folder where the code will live. It's created if it
        doesn't exist, and you can leave it blank and set it later.
      </p>
      <label className="block mb-2 text-xs font-medium text-fg-3">Code folder</label>
      <FolderField value={codeDir} onChange={setCodeDir} autoFocus />
      <label className="flex items-center gap-2 mt-4 text-[13px] text-fg-2 cursor-pointer select-none">
        <input type="checkbox" checked={plan} onChange={e => setPlan(e.target.checked)} className="accent-[var(--accent)]" />
        Have Claude write a build plan now
      </label>
      {error && <div className={alert + ' mt-4 mb-0'}>{error}</div>}
      <div className="flex justify-end gap-2 mt-5">
        <button type="button" className={btn} onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className={btnPrimary} disabled={busy}>{busy ? 'Promoting…' : 'Promote'}</button>
      </div>
    </form>
  );
}

// Project header card: where the code lives and how to start Claude Code there.
function Workspace({ idea, onUpdate }) {
  const [editing, setEditing] = useState(!idea.codeDir);
  const [codeDir, setCodeDir] = useState(idea.codeDir || `~/Desktop/code/${idea.id}`);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(null);

  async function save(e) {
    e.preventDefault();
    setError(null);
    try { await onUpdate({ codeDir: codeDir.trim() }); setEditing(false); } catch (err) { setError(err.message); }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(startCommand(idea));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setError('Could not copy. Select the command and copy it by hand.');
    }
  }

  return (
    <section className="mb-6 rounded-xl border border-line bg-surface p-4 md:p-5">
      <div className="flex items-center gap-2 mb-3">
        <Icon name="terminal" className="text-accent" />
        <span className="font-medium">Workspace</span>
        {!editing && idea.codeDir && (
          <button onClick={() => setEditing(true)} className="ml-auto text-xs text-fg-3 hover:text-fg-2">Change folder</button>
        )}
      </div>

      {editing ? (
        <form onSubmit={save}>
          <FolderField value={codeDir} onChange={setCodeDir} />
          <div className="flex justify-end gap-2 mt-3">
            {idea.codeDir && <button type="button" className={btn} onClick={() => setEditing(false)}>Cancel</button>}
            <button type="submit" className={btnPrimary} disabled={!codeDir.trim()}>Save folder</button>
          </div>
        </form>
      ) : (
        <>
          <div className="mb-3 flex items-center gap-2 text-[13px] text-fg-2">
            <Icon name="folder" className="text-fg-3" />
            <span className="truncate font-mono text-[12.5px]" title={idea.codeDir}>{idea.codeDir}</span>
          </div>
          <div className="text-xs text-fg-3 mb-1.5">Start building: paste this in a terminal to open Claude Code there with this idea as context.</div>
          <div className="flex items-stretch gap-2">
            <code className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-bg border border-line font-mono text-[11.5px] leading-relaxed text-fg-2 break-all select-all">
              {startCommand(idea)}
            </code>
            <button onClick={copy} className={btn + ' h-auto'} title="Copy command">
              <Icon name={copied ? 'check' : 'copy'} /> {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </>
      )}
      {error && <div className={alert + ' mt-3 mb-0'}>{error}</div>}
    </section>
  );
}

const TABS = [
  { key: 'chats', label: 'Chats', icon: 'chat' },
  { key: 'context', label: 'Context', icon: 'doc' },
  { key: 'outcomes', label: 'Outcomes', icon: 'spark' },
];
const GENERATORS = [
  { key: 'summary', label: 'Summary' },
  { key: 'skill', label: 'Skill' },
  { key: 'plan', label: 'Plan' },
];

// Drop a leading "# Title" line since the title is already shown.
const body = (text, title) => {
  const first = text.split('\n')[0];
  return first === '# ' + title ? text.slice(first.length).replace(/^\n+/, '') : text;
};

function Item({ item, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-t border-line first:border-t-0">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2.5 w-full px-3.5 py-3 text-left transition-colors hover:bg-hover"
      >
        <Icon name="chevron" className={'text-fg-3 transition-transform ' + (open ? 'rotate-90' : '')} />
        <span className="flex-1 min-w-0 truncate font-medium">{item.title}</span>
        <span className="hidden md:block max-w-[40%] truncate font-mono text-xs text-fg-3">{item.id}</span>
      </button>
      {open && (
        <pre className="m-0 pl-10 pr-4 pt-0.5 pb-[18px] max-h-[480px] overflow-auto whitespace-pre-wrap break-words font-sans text-[13.5px] leading-[1.65] text-fg-2">
          {body(item.text, item.title)}
        </pre>
      )}
    </div>
  );
}

export default function IdeaView({ id, onChange }) {
  const [idea, setIdea] = useState(null);
  const [tab, setTab] = useState('chats');
  const [working, setWorking] = useState(null); // which generator is running
  const [error, setError] = useState(null);
  const [promoting, setPromoting] = useState(false);

  const load = useCallback(
    () => get('/api/idea/' + id).then(setIdea).catch(e => setError(e.message)),
    [id]
  );
  useEffect(() => { load(); }, [load]);

  async function generate(kind) {
    setWorking(kind);
    setError(null);
    try {
      await post(`/api/idea/${id}/generate`, { kind });
      await load();
      setTab('outcomes');
    } catch (e) {
      setError(e.message);
    } finally {
      setWorking(null);
    }
  }

  async function update(changes) {
    const next = await post(`/api/idea/${id}/update`, changes);
    setIdea(cur => ({ ...cur, ...next }));
    onChange?.();
    return next;
  }

  async function promote(codeDir, withPlan) {
    await update({ stage: 'project', codeDir });
    setPromoting(false);
    if (withPlan) generate('plan');
  }

  async function add(title, text) {
    await post(`/api/idea/${id}/add`, { kind: tab, title, text });
    await load();
  }

  if (!idea) {
    return <div className={page}>{error ? <div className={alert}>{error}</div> : <div className={skeleton} />}</div>;
  }

  const items = idea[tab];
  const isProject = idea.stage === 'project';
  const hasPlan = idea.outcomes.some(o => o.id.startsWith('plan-'));

  return (
    <div className={page}>
      <header className={pageHead}>
        <div className="min-w-0">
          <div className={eyebrow + ' flex items-center gap-1.5'}>
            {isProject
              ? <span className="inline-flex items-center gap-1 px-1.5 py-px rounded-full bg-accent-soft text-accent text-[11px] font-medium"><Icon name="rocket" size={11} /> Project</span>
              : 'Idea'}
            <span className="font-mono text-fg-3">/ {id}</span>
          </div>
          <h1 className={h1}>{idea.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {!isProject && !promoting && (
            <button className={btn} onClick={() => setPromoting(true)} disabled={!!working}>
              <Icon name="rocket" /> Promote to project
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 text-xs text-fg-3">
            <Icon name="spark" /> Generate
          </span>
          <div className="inline-flex p-0.5 rounded-lg bg-surface border border-line-2">
            {GENERATORS.map(g => (
              <button
                key={g.key}
                disabled={!!working}
                onClick={() => generate(g.key)}
                className="inline-flex items-center gap-1.5 h-[26px] px-[11px] rounded-md text-[12.5px] font-medium text-fg-2 transition-colors hover:enabled:bg-hover hover:enabled:text-fg disabled:opacity-50"
              >
                {working === g.key && (
                  <span className="size-[11px] rounded-full border-[1.5px] border-line-2 border-t-accent animate-spin" />
                )}
                {g.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {promoting && !isProject && (
        <PromotePanel idea={idea} hasPlan={hasPlan} onPromote={promote} onCancel={() => setPromoting(false)} />
      )}
      {isProject && <Workspace key={idea.codeDir || 'none'} idea={idea} onUpdate={update} />}

      {working && (
        <div className="flex items-center gap-2.5 mb-5 px-3 py-2.5 rounded-lg border border-line bg-surface text-[13px] text-fg-2">
          <span className="size-3 rounded-full border-[1.5px] border-line-2 border-t-accent animate-spin" />
          Claude is reading this {isProject ? 'project' : 'idea'}'s chats and context to write a {working}. This can take a minute or two.
        </div>
      )}
      {error && <div className={alert}>{error}</div>}

      <div role="tablist" className="flex gap-1 border-b border-line mb-4">
        {TABS.map(t => {
          const on = t.key === tab;
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={on}
              onClick={() => setTab(t.key)}
              className={
                'relative inline-flex items-center gap-[7px] h-9 px-2.5 text-[13px] font-medium transition-colors ' +
                (on
                  ? 'text-fg after:absolute after:inset-x-2 after:-bottom-px after:h-[1.5px] after:rounded-sm after:bg-fg'
                  : 'text-fg-3 hover:text-fg-2')
              }
            >
              <Icon name={t.icon} />
              {t.label}
              <span className={count + (on ? ' !bg-accent-soft !text-accent' : '')}>{idea[t.key].length}</span>
            </button>
          );
        })}
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line px-4 py-7 text-center text-[13px] text-fg-3">
          {tab === 'outcomes' ? 'No outcomes yet. Generate a summary, skill or plan above.' : `No ${tab} yet.`}
        </div>
      ) : (
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          {items.map((i, n) => <Item key={i.id} item={i} defaultOpen={n === 0 && tab === 'outcomes'} />)}
        </div>
      )}

      {tab !== 'outcomes' && (
        <section className="mt-8">
          <div className="text-xs font-medium text-fg-3 mb-2.5">Add {tab === 'chats' ? 'a chat' : 'context'}</div>
          <AddForm key={tab} onSave={add} submitLabel={tab === 'chats' ? 'Add chat' : 'Add context'} />
        </section>
      )}

      {isProject && (
        <div className="mt-10 pt-5 border-t border-line">
          <button
            onClick={() => update({ stage: 'idea' }).catch(e => setError(e.message))}
            className="inline-flex items-center gap-1.5 text-xs text-fg-3 hover:text-fg-2"
          >
            <Icon name="undo" size={13} /> Move back to ideas
          </button>
        </div>
      )}
    </div>
  );
}
