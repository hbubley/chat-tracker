import { useState } from 'react';
import Icon from './Icon.jsx';
import { btnPrimary, count } from './ui.js';

// "3m", "5h", "2d", or a short date.
export function ago(ms) {
  if (!ms) return '';
  const s = (Date.now() - ms) / 1000;
  if (s < 60) return 'now';
  if (s < 3600) return Math.floor(s / 60) + 'm';
  if (s < 86400) return Math.floor(s / 3600) + 'h';
  if (s < 86400 * 7) return Math.floor(s / 86400) + 'd';
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

// Last two path segments, e.g. "Documents/Chat Tracker".
const shortPath = p => p.split('/').filter(Boolean).slice(-2).join('/');

function Row({ active, icon, label, meta, onClick }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={
        'flex items-center gap-[9px] w-full h-[30px] px-2 rounded-md text-left text-[13px] transition-colors ' +
        (active
          ? 'bg-surface-2 text-fg ring-1 ring-inset ring-line'
          : 'text-fg-2 hover:bg-hover hover:text-fg')
      }
    >
      <Icon name={icon} className={active ? 'text-accent' : 'text-fg-3'} />
      <span className="flex-1 min-w-0 truncate">{label}</span>
      {meta && <span className="shrink-0 font-mono text-[10.5px] text-fg-3">{meta}</span>}
    </button>
  );
}

function SectionHead({ title, n, children }) {
  return (
    <div className="flex items-center gap-2 px-2 pt-3.5 pb-1.5 text-[11px] font-medium uppercase tracking-[0.04em] text-fg-3">
      <span>{title}</span>
      <span className={count}>{n}</span>
      <span className="ml-auto flex items-center">{children}</span>
    </div>
  );
}

const INBOX_PAGE = 60;

export default function Sidebar({ inbox, ideas, view, root, syncing, onSync, onNew, onChat, onIdea, onChangeFolder }) {
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(INBOX_PAGE);
  const needle = q.trim().toLowerCase();
  const matches = needle ? inbox.filter(c => c.title.toLowerCase().includes(needle)) : inbox;
  const shown = matches.slice(0, limit);
  const projects = ideas.filter(i => i.stage === 'project');
  const looseIdeas = ideas.filter(i => i.stage !== 'project');

  return (
    <aside className="flex flex-col gap-3.5 shrink-0 w-full md:w-[280px] px-3 py-4 bg-panel border-b md:border-b-0 md:border-r border-line md:overflow-hidden">
      <div className="flex items-center gap-2.5 px-2 pt-1 pb-1.5">
        <span className="size-[18px] rounded-[5px] bg-surface-2 ring-1 ring-inset ring-line-2 bg-[linear-gradient(135deg,var(--accent)_0_50%,transparent_50%)]" />
        <span className="font-mono text-[13px] font-medium tracking-tight">chat tracker</span>
      </div>

      <button className={btnPrimary + ' w-full'} onClick={onNew}>
        <Icon name="plus" />
        <span>Paste a chat</span>
        <kbd className="ml-auto">N</kbd>
      </button>

      <nav className="flex flex-col gap-px min-h-0 md:overflow-y-auto -mx-1 px-1">
        {projects.length > 0 && (
          <>
            <SectionHead title="Projects" n={projects.length} />
            {projects.map(p => (
              <Row
                key={p.id}
                icon="rocket"
                label={p.title}
                active={view.type === 'idea' && view.id === p.id}
                onClick={() => onIdea(p.id)}
              />
            ))}
          </>
        )}

        <SectionHead title="Ideas" n={looseIdeas.length} />
        {looseIdeas.length === 0 && (
          <div className="px-2 py-1 text-[12.5px] text-fg-3">
            {projects.length ? 'Flag a chat to start a new one' : 'Flag a chat to start one'}
          </div>
        )}
        {looseIdeas.map(p => (
          <Row
            key={p.id}
            icon="spark"
            label={p.title}
            active={view.type === 'idea' && view.id === p.id}
            onClick={() => onIdea(p.id)}
          />
        ))}

        <SectionHead title="Inbox" n={inbox.length}>
          <button
            onClick={onSync}
            disabled={syncing}
            title="Sync Claude chats now"
            className="grid place-items-center size-5 rounded text-fg-3 transition-colors hover:enabled:text-fg hover:enabled:bg-hover"
          >
            <Icon name="sync" size={13} className={syncing ? 'animate-spin' : ''} />
          </button>
        </SectionHead>

        {inbox.length > 8 && (
          <div className="flex items-center gap-2 h-8 mx-0.5 mb-1.5 px-2 rounded-md bg-surface border border-line focus-within:border-line-2">
            <Icon name="search" size={13} className="text-fg-3" />
            <input
              value={q}
              onChange={e => { setQ(e.target.value); setLimit(INBOX_PAGE); }}
              placeholder="Search chats"
              className="flex-1 min-w-0 bg-transparent outline-none text-[12.5px] placeholder:text-fg-3"
            />
          </div>
        )}

        {inbox.length === 0 && (
          <div className="px-2 py-1 text-[12.5px] text-fg-3">
            {syncing ? 'Looking for Claude chats…' : 'Your Claude chats will appear here.'}
          </div>
        )}
        {needle && matches.length === 0 && <div className="px-2 py-1 text-[12.5px] text-fg-3">No matches</div>}
        {shown.map(c => (
          <Row
            key={c.id}
            icon="chat"
            label={c.title}
            meta={ago(c.updated)}
            active={view.type === 'chat' && view.id === c.id}
            onClick={() => onChat(c.id)}
          />
        ))}
        {matches.length > shown.length && (
          <button
            onClick={() => setLimit(l => l + INBOX_PAGE)}
            className="mt-1 px-2 py-1.5 text-left text-[12px] text-fg-3 hover:text-fg-2"
          >
            Show more ({matches.length - shown.length})
          </button>
        )}
      </nav>

      <button
        onClick={onChangeFolder}
        title={root + ' (click to change)'}
        className="group mt-auto flex items-center gap-2 w-full px-2 pt-3 pb-1 border-t border-line text-left text-fg-3 transition-colors hover:text-fg-2"
      >
        <Icon name="folder" />
        <span className="flex-1 min-w-0 truncate font-mono text-[11.5px]">{shortPath(root)}</span>
        <span className="text-[11px] opacity-0 group-hover:opacity-100 transition-opacity">Change</span>
      </button>
    </aside>
  );
}
