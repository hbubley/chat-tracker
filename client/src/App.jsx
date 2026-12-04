import { useCallback, useEffect, useState } from 'react';
import { get, post } from './api.js';
import Sidebar from './components/Sidebar.jsx';
import NewChat from './components/NewChat.jsx';
import ChatView from './components/ChatView.jsx';
import ProjectView from './components/ProjectView.jsx';

export default function App() {
  const [state, setState] = useState({ inbox: [], projects: [] });
  // view: { type: 'empty' | 'new' | 'chat' | 'project', id? }
  const [view, setView] = useState({ type: 'empty' });

  const refresh = useCallback(() => get('/api/state').then(setState).catch(console.error), []);
  useEffect(() => { refresh(); }, [refresh]);

  async function flag(id) {
    await post('/api/flag', { id });
    await refresh();
    setView({ type: 'project', id });
  }

  return (
    <div className="app">
      <Sidebar
        inbox={state.inbox}
        projects={state.projects}
        view={view}
        onNew={() => setView({ type: 'new' })}
        onChat={id => setView({ type: 'chat', id })}
        onProject={id => setView({ type: 'project', id })}
      />
      <main>
        {view.type === 'empty' && (
          <p className="muted">Pick a chat from the inbox, or paste one. Flag the good ones to turn them into projects.</p>
        )}
        {view.type === 'new' && (
          <NewChat onSaved={() => { refresh(); setView({ type: 'empty' }); }} />
        )}
        {view.type === 'chat' && <ChatView key={view.id} id={view.id} onFlag={flag} />}
        {view.type === 'project' && <ProjectView key={view.id} id={view.id} />}
      </main>
    </div>
  );
}
