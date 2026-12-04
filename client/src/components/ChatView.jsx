import { useEffect, useState } from 'react';
import { get } from '../api.js';

export default function ChatView({ id, onFlag }) {
  const [text, setText] = useState(null);

  useEffect(() => {
    get('/api/inbox/' + id).then(d => setText(d.text)).catch(e => setText('Error: ' + e.message));
  }, [id]);

  return (
    <>
      <h2>{id}</h2>
      <div className="card"><pre>{text ?? 'Loading...'}</pre></div>
      <button onClick={() => onFlag(id)}>⚑ Flag → make project</button>
    </>
  );
}
