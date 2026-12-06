import { useEffect, useRef, useState } from 'react';
import { get } from '../api.js';
import Icon from './Icon.jsx';
import { alert, btn, btnPrimary, eyebrow, h1, page, pageHead, skeleton } from './ui.js';

// Popover for flagging a chat: start a new idea, or add it to an existing idea or project.
function FlagMenu({ title, ideas, busy, onPick, onClose }) {
  const [name, setName] = useState(title);
  const [q, setQ] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const onDown = e => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [onClose]);

  const needle = q.trim().toLowerCase();
  const list = needle ? ideas.filter(i => i.title.toLowerCase().includes(needle)) : ideas;

  return (
    <div
      ref={ref}
      className="absolute right-0 top-full z-20 mt-2 w-[320px] max-w-[calc(100vw-32px)] rounded-xl border border-line-2 bg-surface shadow-card overflow-hidden"
    >
      <form
        className="p-3"
        onSubmit={e => { e.preventDefault(); if (name.trim() && !busy) onPick({ name: name.trim() }); }}
      >
        <div className="mb-2 text-[11px] font-medium uppercase tracking-[0.04em] text-fg-3">New idea</div>
        <div className="flex gap-2">
          <input
            autoFocus
            value={name}
            onChange={e => setName(e.target.value)}
            onFocus={e => e.target.select()}
            placeholder="Name the idea"
            className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-bg border border-line-2 outline-none text-[13px] focus:border-accent/45"
          />
          <button type="submit" className={btnPrimary} disabled={!name.trim() || busy}>Create</button>
        </div>
      </form>

      {ideas.length > 0 && (
        <div className="border-t border-line">
          <div className="flex items-center gap-2 px-3 pt-3 pb-1.5">
            <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-fg-3">Add to existing</span>
            {ideas.length > 6 && (
              <input
                value={q}
                onChange={e => setQ(e.target.value)}
                placeholder="Filter"
                className="ml-auto w-28 h-6 px-2 rounded-md bg-bg border border-line outline-none text-[12px]"
              />
            )}
          </div>
          <div className="max-h-[240px] overflow-y-auto px-1.5 pb-1.5">
            {list.map(i => (
              <button
                key={i.id}
                disabled={busy}
                onClick={() => onPick({ into: i.id })}
                className="flex items-center gap-2 w-full h-8 px-2 rounded-md text-left text-[13px] text-fg-2 transition-colors hover:enabled:bg-hover hover:enabled:text-fg"
              >
                <Icon name={i.stage === 'project' ? 'rocket' : 'spark'} className="text-fg-3" />
                <span className="flex-1 min-w-0 truncate">{i.title}</span>
                {i.stage === 'project' && <span className="text-[11px] text-fg-3">Project</span>}
              </button>
            ))}
            {list.length === 0 && <div className="px-2 py-2 text-[12.5px] text-fg-3">No matches</div>}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ChatView({ id, title, ideas, onFlag }) {
  const [text, setText] = useState(null);
  const [error, setError] = useState(null);
  const [menu, setMenu] = useState(false);
  const [flagging, setFlagging] = useState(false);

  useEffect(() => {
    get('/api/inbox/' + id).then(d => setText(d.text)).catch(e => setError(e.message));
  }, [id]);

  async function pick(target) {
    setFlagging(true);
    setError(null);
    try {
      await onFlag(id, target);
    } catch (e) {
      setError(e.message);
      setFlagging(false);
    }
  }

  return (
    <div className={page}>
      <header className={pageHead}>
        <div className="min-w-0">
          <div className={eyebrow}>
            Inbox <span className="font-mono text-fg-3">/ {id}</span>
          </div>
          <h1 className={h1}>{title}</h1>
        </div>
        <div className="relative">
          <button className={btn} onClick={() => setMenu(m => !m)} disabled={flagging} aria-expanded={menu}>
            <Icon name="flag" /> {flagging ? 'Flagging…' : 'Flag as idea'}
            <Icon name="chevron" size={12} className={'text-fg-3 transition-transform ' + (menu ? '-rotate-90' : 'rotate-90')} />
          </button>
          {menu && (
            <FlagMenu
              title={title}
              ideas={ideas}
              busy={flagging}
              onPick={pick}
              onClose={() => setMenu(false)}
            />
          )}
        </div>
      </header>
      {error && <div className={alert}>{error}</div>}
      <article className="rounded-xl border border-line bg-surface shadow-card p-[18px] md:px-7 md:py-6">
        {text === null && !error
          ? <div className={skeleton + ' h-28'} />
          : <pre className="m-0 whitespace-pre-wrap break-words font-sans text-sm leading-[1.7] text-fg-2">{text}</pre>}
      </article>
    </div>
  );
}
