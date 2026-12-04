import { useState } from 'react';

// Title + text form. onSave(title, text) may be async; the form clears when it resolves.
export default function AddForm({ onSave }) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!title.trim() || !text.trim() || busy) return;
    setBusy(true);
    try {
      await onSave(title.trim(), text);
      setTitle('');
      setText('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <input placeholder="Title" value={title} onChange={e => setTitle(e.target.value)} />
      <textarea placeholder="Paste text..." value={text} onChange={e => setText(e.target.value)} />
      <button onClick={submit} disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
    </div>
  );
}
