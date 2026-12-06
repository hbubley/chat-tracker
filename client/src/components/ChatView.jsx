import { useEffect, useState } from 'react';
import { get } from '../api.js';
import Icon from './Icon.jsx';
import { alert, btn, eyebrow, h1, page, pageHead, skeleton } from './ui.js';

export default function ChatView({ id, title, onFlag }) {
  const [text, setText] = useState(null);
  const [error, setError] = useState(null);
  const [flagging, setFlagging] = useState(false);

  useEffect(() => {
    get('/api/inbox/' + id).then(d => setText(d.text)).catch(e => setError(e.message));
  }, [id]);

  async function flag() {
    setFlagging(true);
    try { await onFlag(id); } catch (e) { setError(e.message); setFlagging(false); }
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
        <button className={btn} onClick={flag} disabled={flagging}>
          <Icon name="flag" /> {flagging ? 'Flagging…' : 'Flag as project'}
        </button>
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
