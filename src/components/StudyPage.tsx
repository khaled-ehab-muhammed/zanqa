import { useCallback, useEffect, useState } from 'react';
import { addDays, addMonths, cairoToday, dayLabel, fillRatio, monthEnd, monthStart, shortHours, weekStart } from '../lib/dates';
import { getStudyLog, type DaySummary, type StudyLog } from '../lib/study';
import { friendlyError } from '../lib/errors';
import { DayPopup } from './DayPopup';

export function StudyPage() {
  const today = cairoToday();
  const [week, setWeek] = useState(weekStart(today));
  const [month, setMonth] = useState(monthStart(today));
  const [weekLog, setWeekLog] = useState<StudyLog | null>(null);
  const [monthLog, setMonthLog] = useState<StudyLog | null>(null);
  const [open, setOpen] = useState<DaySummary | null>(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let dead = false;
    Promise.all([getStudyLog(week, addDays(week, 6)), getStudyLog(month, monthEnd(month))])
      .then(([w, m]) => { if (!dead) { setWeekLog(w); setMonthLog(m); setError(''); } })
      .catch((e) => { if (!dead) setError(friendlyError(e)); });
    return () => { dead = true; };
  }, [week, month, version]);

  const close = useCallback(() => { setOpen(null); setVersion((v) => v + 1); }, []);

  // while new data loads, show empty days of the right week / month rather than the old ones
  const blank = (from: string, n: number): DaySummary[] =>
    Array.from({ length: n }, (_, i) => ({ day: addDays(from, i), seconds: 0, todos: 0, done: 0, noted: false }));
  const weekDays = weekLog?.days[0]?.day === week ? weekLog.days : blank(week, 7);
  const monthDays = monthLog?.days[0]?.day === month ? monthLog.days : blank(month, Number(monthEnd(month).slice(8)));

  const weekTotal = weekDays.reduce((sum, d) => sum + d.seconds, 0);
  const best = weekDays.reduce((a, b) => (b.seconds > a.seconds ? b : a));
  const studied = monthDays.filter((d) => d.seconds > 0);
  const monthTotal = studied.reduce((sum, d) => sum + d.seconds, 0);
  const top = Math.max(3600, best.seconds);
  const gap = (new Date(`${month}T00:00:00Z`).getUTCDay() + 1) % 7; // empty squares before day 1

  return (
    <div className="study scroll">
      <div className="study-head">
        <h2>سجل المذاكرة</h2>
        <a className="btn small ghost" href="#">رجوع</a>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      <dl className="study-stats">
        <div><dt>الأسبوع</dt><dd>{shortHours(weekTotal)}</dd></div>
        <div><dt>أقوى يوم</dt><dd>{best.seconds ? dayLabel(best.day, { weekday: 'long' }) : '—'}</dd></div>
        <div><dt>متوسط يومك</dt><dd>{studied.length ? shortHours(monthTotal / studied.length) : '—'}</dd></div>
        <div><dt>أيام ورا بعض</dt><dd>{monthLog?.streak ?? 0}</dd></div>
      </dl>

      <section className="card chart-card">
        <div className="card-head">
          <h3>ساعات الأسبوع</h3>
          <div className="stepper">
            <button type="button" aria-label="الأسبوع اللي قبله" onClick={() => setWeek(addDays(week, -7))}>›</button>
            <span>{dayLabel(week, { day: 'numeric', month: 'short' })} – {dayLabel(addDays(week, 6), { day: 'numeric', month: 'short' })}</span>
            <button type="button" aria-label="الأسبوع اللي بعده" disabled={addDays(week, 7) > today} onClick={() => setWeek(addDays(week, 7))}>‹</button>
          </div>
        </div>
        <div className="bars">
          {weekDays.map((d) => (
            <button key={d.day} type="button" className={d.seconds && d.day === best.day ? 'bar best' : 'bar'}
              aria-label={`${dayLabel(d.day, { weekday: 'long' })}: ${shortHours(d.seconds)}`} onClick={() => setOpen(d)}>
              <small>{d.seconds ? shortHours(d.seconds) : ''}</small>
              <span className="track"><span style={{ height: `${(d.seconds / top) * 100}%` }} /></span>
              <small>{dayLabel(d.day, { weekday: 'short' })}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="card cal-card">
        <div className="card-head">
          <div className="stepper">
            <button type="button" aria-label="الشهر اللي قبله" onClick={() => setMonth(addMonths(month, -1))}>›</button>
            <span>{dayLabel(month, { month: 'long', year: 'numeric' })}</span>
            <button type="button" aria-label="الشهر اللي بعده" disabled={addMonths(month, 1) > addMonths(today, 1)} onClick={() => setMonth(addMonths(month, 1))}>‹</button>
          </div>
          <span className="muted">الإجمالي {shortHours(monthTotal)}</span>
        </div>
        <div className="cal">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} className="cal-week">{dayLabel(addDays('2027-01-02', i), { weekday: 'narrow' })}</span>
          ))}
          {Array.from({ length: gap }, (_, i) => <span key={`gap${i}`} />)}
          {monthDays.map((d) => (
            <button key={d.day} type="button" className={d.day === today ? 'cell today' : 'cell'} onClick={() => setOpen(d)}
              aria-label={`${dayLabel(d.day, { day: 'numeric', month: 'long' })}: ${shortHours(d.seconds)}${d.todos ? `، ${d.done} من ${d.todos} مهام` : ''}`}>
              <span className="fill" style={{ height: `${fillRatio(d.seconds) * 100}%` }} />
              <span className="num">{Number(d.day.slice(8))}</span>
              {(d.todos > 0 || d.noted) && <span className={d.todos && d.done === d.todos ? 'dot all' : 'dot'} />}
            </button>
          ))}
        </div>
        <p className="muted cal-hint">المربع بيتملي كامل عند 12 ساعة. دوس على أي يوم تشوف تفاصيله.</p>
      </section>

      {open && <DayPopup day={open.day} seconds={open.seconds} onClose={close} />}
    </div>
  );
}
