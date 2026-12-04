import { useCallback, useEffect, useState } from 'react';
import { get, post } from '../api.js';
import AddForm from './AddForm.jsx';

const TABS = ['chats', 'context', 'outcomes'];
const GENERATORS = ['summary', 'skill', 'plan'];

export default function ProjectView({ id }) {
  const [project, setProject] = useState(null);
  const [tab, setTab] = useState('chats');
  const [working, setWorking] = useState(null); // which generator is running
  const [error, setError] = useState(null);

  const load = useCallback(
    () => get('/api/project/' + id).then(setProject).catch(e => setError(e.message)),
    [id]
  );
  useEffect(() => { load(); }, [load]);

  async function generate(kind) {
    setWorking(kind);
    setError(null);
    try {
      await post(`/api/project/${id}/generate`, { kind });
      await load();
      setTab('outcomes');
    } catch (e) {
      setError(e.message);
    } finally {
      setWorking(null);
    }
  }

  async function add(title, text) {
    await post(`/api/project/${id}/add`, { kind: tab, title, text });
    await load();
  }

  if (!project) return <p className="muted">{error || 'Loading...'}</p>;

  return (
    <>
      <h2>{id}</h2>

      <div>
        {GENERATORS.map(k => (
          <button key={k} className="ghost" disabled={!!working} onClick={() => generate(k)}>
            {working === k ? 'Working...' : 'Generate ' + k}
          </button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}

      <div className="tabs">
        {TABS.map(k => (
          <button key={k} className={k === tab ? 'on' : ''} onClick={() => setTab(k)}>
            {k} ({project[k].length})
          </button>
        ))}
      </div>

      {project[tab].map(i => (
        <div className="card" key={i.id}>
          <h4>{i.title}</h4>
          <pre>{i.text}</pre>
        </div>
      ))}

      {tab !== 'outcomes' && (
        <>
          <h3>Add {tab === 'chats' ? 'chat' : 'context'}</h3>
          <AddForm onSave={add} />
        </>
      )}
    </>
  );
}
