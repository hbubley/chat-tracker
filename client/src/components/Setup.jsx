import { useState } from 'react';
import { post } from '../api.js';
import Icon from './Icon.jsx';
import { alert, btn, btnPrimary, h1 } from './ui.js';

// Picks the folder where chats are stored. Shown on first launch, and from the sidebar to change it.
export default function Setup({ current, suggested, onDone, onCancel }) {
  const [root, setRoot] = useState(current || suggested || '');
  const [busy, setBusy] = useState(null); // 'browse' | 'save'
  const [error, setError] = useState(null);
  const firstRun = !current;

  async function browse() {
    setBusy('browse');
    setError(null);
    try {
      const { path } = await post('/api/pick-folder', {});
      if (path) setRoot(path);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  async function save(e) {
    e.preventDefault();
    if (!root.trim() || busy) return;
    setBusy('save');
    setError(null);
    try {
      const cfg = await post('/api/config', { root });
      onDone(cfg.root);
    } catch (e) {
      setError(e.message);
      setBusy(null);
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12">
      <form onSubmit={save} className="w-full max-w-[480px]">
        <div className="grid place-items-center size-11 mb-6 rounded-xl text-accent bg-surface border border-line-2 shadow-card">
          <Icon name="folder" size={22} />
        </div>
        <h1 className={h1}>{firstRun ? 'Where should your chats live?' : 'Change data folder'}</h1>
        <p className="mt-2 mb-7 text-fg-2">
          Chat Tracker saves every chat, project and generated outcome as plain markdown in this folder,
          so it doubles as context you can open, search or sync anywhere.
        </p>

        <label htmlFor="root" className="block mb-2 text-xs font-medium text-fg-3">Folder</label>
        <div className="flex gap-2">
          <div className="flex flex-1 min-w-0 items-center gap-2 h-10 px-3 rounded-lg bg-surface border border-line-2 transition focus-within:border-accent/45 focus-within:ring-[3px] focus-within:ring-accent-soft">
            <Icon name="folder" className="text-fg-3" />
            <input
              id="root"
              autoFocus
              spellCheck={false}
              value={root}
              onChange={e => setRoot(e.target.value)}
              placeholder="~/Documents/Chat Tracker"
              className="flex-1 min-w-0 bg-transparent outline-none font-mono text-[12.5px] placeholder:text-fg-3"
            />
          </div>
          <button type="button" className={btn + ' h-10'} onClick={browse} disabled={!!busy}>
            {busy === 'browse' ? 'Waiting…' : 'Browse…'}
          </button>
        </div>
        <p className="mt-2 text-xs text-fg-3">
          The folder is created if it doesn't exist. Existing files in it are left alone.
        </p>

        {error && <div className={alert + ' mt-5 mb-0'}>{error}</div>}

        <div className="flex items-center justify-end gap-2 mt-8">
          {onCancel && (
            <button type="button" className={btn} onClick={onCancel} disabled={busy === 'save'}>Cancel</button>
          )}
          <button type="submit" className={btnPrimary} disabled={!root.trim() || !!busy}>
            {busy === 'save' ? 'Setting up…' : firstRun ? 'Continue' : 'Use this folder'}
            {busy !== 'save' && <Icon name="chevron" />}
          </button>
        </div>
      </form>
    </div>
  );
}
