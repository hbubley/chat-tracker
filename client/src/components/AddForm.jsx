import { useState } from 'react';
import { btnPrimary } from './ui.js';

// Title + text form. onSave(title, text) may be async; the form clears when it resolves.
export default function AddForm({ onSave, submitLabel = 'Save', placeholder = 'Paste text…' }) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const ready = title.trim() && text.trim() && !busy;

  async function submit() {
    if (!ready) return;
    setBusy(true);
    try {
      await onSave(title.trim(), text);
      setTitle('');
      setText('');
    } finally {
      setBusy(false);
    }
  }

  const field = 'block w-full bg-transparent border-0 outline-none placeholder:text-fg-3';

  return (
    <div
      onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(); }}
      className="rounded-xl border border-line-2 bg-surface shadow-card transition focus-within:border-accent/45 focus-within:ring-[3px] focus-within:ring-accent-soft"
    >
      <input
        className={field + ' px-4 pt-3.5 pb-1 text-[15px] font-medium text-fg'}
        placeholder="Title"
        value={title}
        onChange={e => setTitle(e.target.value)}
      />
      <textarea
        className={field + ' px-4 pt-1.5 pb-3 min-h-[180px] resize-y leading-relaxed text-fg-2'}
        placeholder={placeholder}
        value={text}
        onChange={e => setText(e.target.value)}
      />
      <div className="flex items-center justify-between py-2 pr-2 pl-4 border-t border-line">
        <span className="inline-flex items-center gap-1 text-xs text-fg-3">
          <kbd>⌘</kbd><kbd>↵</kbd> to save
        </span>
        <button className={btnPrimary} onClick={submit} disabled={!ready}>
          {busy ? 'Saving…' : submitLabel}
        </button>
      </div>
    </div>
  );
}
