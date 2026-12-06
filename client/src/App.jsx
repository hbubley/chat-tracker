import { useCallback, useEffect, useRef, useState } from 'react';
import { get, post } from './api.js';
import Sidebar from './components/Sidebar.jsx';
import NewChat from './components/NewChat.jsx';
import ChatView from './components/ChatView.jsx';
import ProjectView from './components/ProjectView.jsx';
import Setup from './components/Setup.jsx';
import Icon from './components/Icon.jsx';
import { btnPrimary, h1 } from './components/ui.js';

export default function App() {
  const [config, setConfig] = useState(null); // { root, suggested } once loaded
  const [configError, setConfigError] = useState(null);
  const [state, setState] = useState({ inbox: [], projects: [] });
  // view: { type: 'empty' | 'new' | 'chat' | 'project' | 'setup', id? }
  const [view, setView] = useState({ type: 'empty' });
  const ready = !!config?.root && view.type !== 'setup';
  const readyRef = useRef(false);
  readyRef.current = ready;

  const refresh = useCallback(() => get('/api/state').then(setState).catch(console.error), []);
  useEffect(() => {
    get('/api/config').then(setConfig).catch(e => setConfigError(e.message));
  }, []);
  useEffect(() => { if (config?.root) refresh(); }, [config?.root, refresh]);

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

  async function flag(id) {
    await post('/api/flag', { id });
    await refresh();
    setView({ type: 'project', id });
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
          setState({ inbox: [], projects: [] });
          setConfig(c => ({ ...c, root }));
          setView({ type: 'empty' });
          refresh();
        }}
      />
    );
  }

  return (
    <div className="flex flex-col md:flex-row min-h-full md:h-full">
      <Sidebar
        inbox={state.inbox}
        projects={state.projects}
        view={view}
        root={config.root}
        onChangeFolder={() => setView({ type: 'setup' })}
        onNew={() => setView({ type: 'new' })}
        onChat={id => setView({ type: 'chat', id })}
        onProject={id => setView({ type: 'project', id })}
      />
      <main className="flex-1 min-w-0 overflow-auto">
        {view.type === 'empty' && (
          <div className="flex flex-col items-center justify-center min-h-[60vh] md:h-full px-6 py-10 text-center">
            <div className="grid place-items-center size-11 mb-5 rounded-xl text-accent bg-surface border border-line-2 shadow-card">
              <Icon name="layers" size={22} />
            </div>
            <h1 className={h1 + ' !text-xl'}>Collect chats. Keep the good ones.</h1>
            <p className="max-w-[380px] mt-2 mb-[22px] text-fg-2">
              Paste a conversation into the inbox, then flag the ones worth keeping to turn them into projects.
            </p>
            <button className={btnPrimary} onClick={() => setView({ type: 'new' })}>
              <Icon name="plus" /> New chat <kbd className="ml-1">N</kbd>
            </button>
          </div>
        )}
        {view.type === 'new' && (
          <NewChat onSaved={() => { refresh(); setView({ type: 'empty' }); }} />
        )}
        {view.type === 'chat' && <ChatView key={view.id} id={view.id} title={title} onFlag={flag} />}
        {view.type === 'project' && <ProjectView key={view.id} id={view.id} />}
      </main>
    </div>
  );
}
