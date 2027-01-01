import { useState, type FormEvent } from 'react';
import { addTodo, deleteTodo, setTodo, type Todo } from '../lib/study';

type Props = { day: string; todos: Todo[] | null; run: (change: () => Promise<unknown>) => Promise<boolean> };

export function TodoList({ day, todos, run }: Props) {
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  async function add(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    if (await run(() => addTodo(day, body))) setDraft('');
    setBusy(false);
  }

  return (
    <>
      <ul className="todo-list scroll">
        {todos === null && <li className="muted">لحظة...</li>}
        {todos?.length === 0 && <li className="muted">ناوي تذاكر إيه؟ اكتبه تحت.</li>}
        {todos?.map((t) => (
          <li key={t.id} className={t.done ? 'todo done' : 'todo'}>
            <label>
              <input type="checkbox" checked={t.done} onChange={() => void run(() => setTodo(t.id, !t.done))} />
              <span>{t.body}</span>
            </label>
            <button type="button" aria-label={`امسح: ${t.body}`} onClick={() => void run(() => deleteTodo(t.id))}>×</button>
          </li>
        ))}
      </ul>
      <form className="todo-form" onSubmit={add}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={200} placeholder="مهمة جديدة" aria-label="مهمة جديدة" />
        <button className="btn small secondary" disabled={busy || !draft.trim()}>ضيف</button>
      </form>
    </>
  );
}
