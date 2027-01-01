import { useTodos } from '../lib/useTodos';
import { TodoList } from './TodoList';

/** The lobby to-do box. Tasks stay until done; a done task is recorded on that day in the log. */
export function TodoBox() {
  const { todos, error, add, toggle, remove, clear } = useTodos();

  return (
    <section className="card todo-card">
      <div className="card-head">
        <h2>مهامي</h2>
        {!!todos?.length && (
          <button type="button" className="btn small reset" onClick={() => {
            if (window.confirm('هتمسح كل المهام من القايمة. اللي خلصته هيفضل متسجل في السجل. متأكد؟')) clear();
          }}>امسح الكل</button>
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <TodoList todos={todos} onAdd={add} onToggle={toggle} onRemove={remove} />
    </section>
  );
}
