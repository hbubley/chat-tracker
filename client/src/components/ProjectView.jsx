import { useCallback, useEffect, useState } from 'react';
import { get, post } from '../api.js';
import AddForm from './AddForm.jsx';
import Icon, { humanize } from './Icon.jsx';
import { alert, count, eyebrow, h1, page, pageHead, skeleton } from './ui.js';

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

export default function ProjectView({ id }) {
  const [project, setProject] = useState(null);
  const [tab, setTab] = useState('chats');
  const [working, setWorking] = useState(null); // which generator is running
  const [error, setError] = useState(null);

  const load = useCallback(
    () => get('/api/project/' + id).then(setProject).catch(e => setError(e.message)),
    [id]
  );
  useEffect(() => { load(); }, [load]);

  async function generate(kind) {
    setWorking(kind);
    setError(null);
    try {
      await post(`/api/project/${id}/generate`, { kind });
      await load();
      setTab('outcomes');
    } catch (e) {
      setError(e.message);
    } finally {
      setWorking(null);
    }
  }

  async function add(title, text) {
    await post(`/api/project/${id}/add`, { kind: tab, title, text });
    await load();
  }

  if (!project) {
    return <div className={page}>{error ? <div className={alert}>{error}</div> : <div className={skeleton} />}</div>;
  }

  const items = project[tab];

  return (
    <div className={page}>
      <header className={pageHead}>
        <div className="min-w-0">
          <div className={eyebrow}>
            Project <span className="font-mono text-fg-3">/ {id}</span>
          </div>
          <h1 className={h1}>{humanize(id)}</h1>
        </div>
        <div className="flex items-center gap-2.5">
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

      {working && (
        <div className="flex items-center gap-2.5 mb-5 px-3 py-2.5 rounded-lg border border-line bg-surface text-[13px] text-fg-2">
          <span className="size-3 rounded-full border-[1.5px] border-line-2 border-t-accent animate-spin" />
          Claude is reading this project's chats and context to write a {working}. This can take a minute or two.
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
              <span className={count + (on ? ' !bg-accent-soft !text-accent' : '')}>{project[t.key].length}</span>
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
    </div>
  );
}
