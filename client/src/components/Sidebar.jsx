import Icon, { humanize } from './Icon.jsx';
import { btnPrimary, count } from './ui.js';

function Row({ active, icon, label, onClick }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={
        'group flex items-center gap-[9px] w-full h-[30px] px-2 rounded-md text-left text-[13px] transition-colors ' +
        (active
          ? 'bg-surface-2 text-fg ring-1 ring-inset ring-line'
          : 'text-fg-2 hover:bg-hover hover:text-fg')
      }
    >
      <Icon name={icon} className={active ? 'text-accent' : 'text-fg-3'} />
      <span className="truncate">{label}</span>
    </button>
  );
}

function Section({ title, n, empty, children }) {
  return (
    <>
      <div className="flex items-center justify-between px-2 pt-3.5 pb-1.5 text-[11px] font-medium uppercase tracking-[0.04em] text-fg-3">
        <span>{title}</span>
        <span className={count}>{n}</span>
      </div>
      {n === 0 && <div className="px-2 py-1 text-[12.5px] text-fg-3">{empty}</div>}
      {children}
    </>
  );
}

// Last two path segments, e.g. "Documents/Chat Tracker".
const shortPath = p => p.split('/').filter(Boolean).slice(-2).join('/');

export default function Sidebar({ inbox, projects, view, root, onNew, onChat, onProject, onChangeFolder }) {
  return (
    <aside className="flex flex-col gap-3.5 shrink-0 w-full md:w-[260px] px-3 py-4 bg-panel border-b md:border-b-0 md:border-r border-line overflow-auto">
      <div className="flex items-center gap-2.5 px-2 pt-1 pb-1.5">
        <span className="size-[18px] rounded-[5px] bg-surface-2 ring-1 ring-inset ring-line-2 bg-[linear-gradient(135deg,var(--accent)_0_50%,transparent_50%)]" />
        <span className="font-mono text-[13px] font-medium tracking-tight">chat tracker</span>
      </div>

      <button className={btnPrimary + ' w-full'} onClick={onNew}>
        <Icon name="plus" />
        <span>New chat</span>
        <kbd className="ml-auto">N</kbd>
      </button>

      <nav className="flex flex-col gap-px">
        <Section title="Inbox" n={inbox.length} empty="Nothing here yet">
          {inbox.map(c => (
            <Row
              key={c.id}
              icon="chat"
              label={c.title}
              active={view.type === 'chat' && view.id === c.id}
              onClick={() => onChat(c.id)}
            />
          ))}
        </Section>
        <Section title="Projects" n={projects.length} empty="Flag a chat to start one">
          {projects.map(p => (
            <Row
              key={p}
              icon="folder"
              label={humanize(p)}
              active={view.type === 'project' && view.id === p}
              onClick={() => onProject(p)}
            />
          ))}
        </Section>
      </nav>

      <button
        onClick={onChangeFolder}
        title={root + ' (click to change)'}
        className="group mt-auto flex items-center gap-2 w-full px-2 py-2 rounded-md text-left text-fg-3 border-t border-line pt-3 transition-colors hover:text-fg-2"
      >
        <Icon name="folder" />
        <span className="flex-1 min-w-0 truncate font-mono text-[11.5px]">{shortPath(root)}</span>
        <span className="text-[11px] opacity-0 group-hover:opacity-100 transition-opacity">Change</span>
      </button>
    </aside>
  );
}
