export default function Sidebar({ inbox, projects, view, onNew, onChat, onProject }) {
  return (
    <aside>
      <button onClick={onNew}>+ Paste chat</button>

      <h3>Inbox ({inbox.length})</h3>
      {inbox.map(c => (
        <div
          key={c.id}
          className={'row' + (view.type === 'chat' && view.id === c.id ? ' on' : '')}
          onClick={() => onChat(c.id)}
        >
          {c.title}
        </div>
      ))}

      <h3>Projects ({projects.length})</h3>
      {projects.map(p => (
        <div
          key={p}
          className={'row' + (view.type === 'project' && view.id === p ? ' on' : '')}
          onClick={() => onProject(p)}
        >
          📁 {p}
        </div>
      ))}
    </aside>
  );
}
