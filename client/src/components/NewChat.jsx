import { post } from '../api.js';
import AddForm from './AddForm.jsx';
import { eyebrow, h1, page, pageHead } from './ui.js';

export default function NewChat({ onSaved }) {
  return (
    <div className={page}>
      <header className={pageHead}>
        <div>
          <div className={eyebrow}>Inbox</div>
          <h1 className={h1}>New chat</h1>
        </div>
      </header>
      <AddForm
        submitLabel="Add to inbox"
        placeholder="Paste the conversation…"
        onSave={async (title, text) => { await post('/api/chat', { title, text }); onSaved(); }}
      />
    </div>
  );
}
