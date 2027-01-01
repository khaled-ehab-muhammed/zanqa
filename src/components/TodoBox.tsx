import { useState } from 'react';
import { addDays, cairoToday, dayLabel } from '../lib/dates';
import { useDay } from '../lib/study';
import { TodoList } from './TodoList';

/** The lobby to-do box. Arrows move between days, so tomorrow can be planned tonight. */
export function TodoBox() {
  const today = cairoToday();
  const [day, setDay] = useState(today);
  const { data, error, run } = useDay(day);
  const name = day === today ? 'النهاردة'
    : day === addDays(today, 1) ? 'بكرة'
    : day === addDays(today, -1) ? 'امبارح'
    : dayLabel(day, { weekday: 'long', day: 'numeric', month: 'short' });

  return (
    <section className="card todo-card">
      <div className="card-head">
        <h2>مهامي</h2>
        <div className="stepper">
          <button type="button" aria-label="اليوم اللي قبله" onClick={() => setDay(addDays(day, -1))}>›</button>
          <span>{name}</span>
          <button type="button" aria-label="اليوم اللي بعده" onClick={() => setDay(addDays(day, 1))}>‹</button>
        </div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <TodoList day={day} todos={data?.todos ?? null} run={run} />
    </section>
  );
}
