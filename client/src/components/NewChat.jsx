import { post } from '../api.js';
import AddForm from './AddForm.jsx';

export default function NewChat({ onSaved }) {
  return (
    <>
      <h2>New chat</h2>
      <AddForm onSave={async (title, text) => { await post('/api/chat', { title, text }); onSaved(); }} />
    </>
  );
}
