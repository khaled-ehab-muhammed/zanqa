import { useCallback, useEffect, useRef, useState } from 'react';
import { addTodo, clearTodos, deleteTodo, getTodos, setTodo, type Todo } from './study';
import { friendlyError } from './errors';

/** The to-do list. Changes show at once and are saved in the background, one after another, in order. */
export function useTodos() {
  const [todos, setTodos] = useState<Todo[] | null>(null);
  const [error, setError] = useState('');
  const queue = useRef<Promise<void>>(Promise.resolve());
  const waiting = useRef(0);

  const reload = useCallback(async () => {
    try {
      const list = await getTodos();
      if (!waiting.current) setTodos(list);
    } catch (e) {
      setError(friendlyError(e));
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  function save(show: (list: Todo[]) => Todo[], change: () => Promise<unknown>) {
    setError('');
    setTodos((list) => show(list ?? []));
    waiting.current += 1;
    queue.current = queue.current.then(async () => {
      try {
        await change();
      } catch (e) {
        setError(friendlyError(e)); // the reload below puts the list back as the server has it
      }
      waiting.current -= 1;
      if (!waiting.current) await reload();
    });
  }

  return {
    todos,
    error,
    add: (body: string) => save((l) => [...l, { id: `new-${Date.now()}`, body, done: false }], () => addTodo(body)),
    toggle: (t: Todo) => save((l) => l.map((x) => (x.id === t.id ? { ...x, done: !t.done } : x)), () => setTodo(t.id, !t.done)),
    remove: (t: Todo) => save((l) => l.filter((x) => x.id !== t.id), () => deleteTodo(t.id)),
    clear: () => save(() => [], clearTodos),
  };
}
