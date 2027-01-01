import { useState, type FormEvent } from 'react';
import type { Todo } from '../lib/study';

type Props = { todos: Todo[] | null; onAdd: (body: string) => void; onToggle: (t: Todo) => void; onRemove: (t: Todo) => void };

export function TodoList({ todos, onAdd, onToggle, onRemove }: Props) {
  const [draft, setDraft] = useState('');

  function add(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    onAdd(body);
    setDraft('');
  }

  return (
    <>
      <ul className="todo-list scroll">
        {todos === null && <li className="muted">لحظة...</li>}
        {todos?.length === 0 && <li className="muted">ناوي تذاكر إيه؟ اكتبه تحت.</li>}
        {todos?.map((t) => {
          const saving = t.id.startsWith('new-'); // no real id yet
          return (
            <li key={t.id} className={t.done ? 'todo done' : 'todo'}>
              <label>
                <input type="checkbox" checked={t.done} disabled={saving} onChange={() => onToggle(t)} />
                <span>{t.body}</span>
              </label>
              <button type="button" aria-label={`امسح: ${t.body}`} disabled={saving} onClick={() => onRemove(t)}>×</button>
            </li>
          );
        })}
      </ul>
      <form className="todo-form" onSubmit={add}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={200} placeholder="مهمة جديدة" aria-label="مهمة جديدة" />
        <button className="btn small secondary" disabled={!draft.trim()}>ضيف</button>
      </form>
    </>
  );
}
