import { useCallback, useEffect, useRef, useState } from 'react';
import { get, post } from './api.js';
import Sidebar from './components/Sidebar.jsx';
import NewChat from './components/NewChat.jsx';
import ChatView from './components/ChatView.jsx';
import IdeaView from './components/IdeaView.jsx';
import Setup from './components/Setup.jsx';
import Icon from './components/Icon.jsx';
import { btnPrimary, h1 } from './components/ui.js';

const EMPTY = { inbox: [], ideas: [] };

export default function App() {
  const [config, setConfig] = useState(null); // { root, suggested } once loaded
  const [configError, setConfigError] = useState(null);
  const [state, setState] = useState(EMPTY);
  const [syncing, setSyncing] = useState(false);
  // view: { type: 'empty' | 'new' | 'chat' | 'idea' | 'setup', id? }
  const [view, setView] = useState({ type: 'empty' });
  const ready = !!config?.root && view.type !== 'setup';
  const readyRef = useRef(false);
  readyRef.current = ready;

  const refresh = useCallback(() => get('/api/state').then(setState).catch(console.error), []);

  const syncNow = useCallback(async () => {
    setSyncing(true);
    try { await post('/api/sync', {}); await refresh(); } catch (e) { console.error(e); } finally { setSyncing(false); }
  }, [refresh]);

  useEffect(() => {
    get('/api/config').then(setConfig).catch(e => setConfigError(e.message));
  }, []);

  // Load on start, then keep the inbox fresh while the app is open (the server syncs every minute).
  useEffect(() => {
    if (!config?.root) return;
    refresh();
    const t = setInterval(() => { if (!document.hidden) refresh(); }, 30_000);
    return () => clearInterval(t);
  }, [config?.root, refresh]);

  // "N" opens a new chat when not typing somewhere.
  useEffect(() => {
    const onKey = e => {
      const t = e.target.tagName;
      if (e.key.toLowerCase() === 'n' && readyRef.current && !e.metaKey && !e.ctrlKey && !e.altKey && t !== 'INPUT' && t !== 'TEXTAREA') {
        e.preventDefault();
        setView({ type: 'new' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // target: { into: ideaId } to add to an existing idea, or { name } to start a new one.
  async function flag(id, target) {
    const { idea } = await post('/api/flag', { id, ...target });
    await refresh();
    setView({ type: 'idea', id: idea });
  }

  const title = view.type === 'chat'
    ? state.inbox.find(c => c.id === view.id)?.title ?? view.id
    : view.id;

  if (configError) {
    return (
      <div className="grid min-h-full place-items-center p-6 text-center text-fg-2">
        <p>Can't reach the Chat Tracker server ({configError}). Is <code className="font-mono">npm run dev</code> running?</p>
      </div>
    );
  }
  if (!config) return null;

  if (!ready) {
    return (
      <Setup
        current={config.root}
        suggested={config.suggested}
        onCancel={config.root ? () => setView({ type: 'empty' }) : null}
        onDone={root => {
          setState(EMPTY);
          setConfig(c => ({ ...c, root }));
          setView({ type: 'empty' });
        }}
      />
    );
  }

  return (
    <div className="flex flex-col md:flex-row min-h-full md:h-full">
      <Sidebar
        inbox={state.inbox}
        ideas={state.ideas}
        view={view}
        root={config.root}
        syncing={syncing}
        onSync={syncNow}
        onChangeFolder={() => setView({ type: 'setup' })}
        onNew={() => setView({ type: 'new' })}
        onChat={id => setView({ type: 'chat', id })}
        onIdea={id => setView({ type: 'idea', id })}
      />
      <main className="flex-1 min-w-0 overflow-auto">
        {view.type === 'empty' && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] md:h-full px-6 py-10 text-center">
            <div className="grid place-items-center size-11 mb-5 rounded-xl text-accent bg-surface border border-line-2 shadow-card">
              <Icon name="layers" size={22} />
            </div>
            <h1 className={h1 + ' !text-xl'}>Every Claude chat, in one place.</h1>
            <p className="max-w-[400px] mt-2 mb-[22px] text-fg-2">
              Your Claude Code sessions land in the inbox automatically. Flag the good ones into ideas, and
              promote an idea to a project when you're ready to build it.
            </p>
            <div className="flex items-center gap-2">
              <button className={btnPrimary} onClick={syncNow} disabled={syncing}>
                <Icon name="sync" className={syncing ? 'animate-spin' : ''} /> {syncing ? 'Syncing…' : 'Sync now'}
              </button>
              <button
                className="inline-flex items-center gap-[7px] h-8 px-3 rounded-lg text-[13px] font-medium text-fg-2 hover:text-fg"
                onClick={() => setView({ type: 'new' })}
              >
                Paste a chat <kbd>N</kbd>
              </button>
            </div>
          </div>
        )}
        {view.type === 'new' && (
          <NewChat onSaved={() => { refresh(); setView({ type: 'empty' }); }} />
        )}
        {view.type === 'chat' && <ChatView key={view.id} id={view.id} title={title} ideas={state.ideas} onFlag={flag} />}
        {view.type === 'idea' && <IdeaView key={view.id} id={view.id} onChange={refresh} />}
      </main>
    </div>
  );
}
