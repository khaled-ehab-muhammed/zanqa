import { useEffect, useState } from 'react';
import { dayLabel, shortHours } from '../lib/dates';
import { setDayNote, useDay } from '../lib/study';

const clock = (iso: string) =>
  new Intl.DateTimeFormat('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

type Props = { day: string; seconds: number; onClose: () => void };

/** What got done and how long was studied on one day. */
export function DayPopup({ day, seconds, onClose }: Props) {
  const { data, error, run } = useDay(day);
  const [note, setNote] = useState<string | null>(null);
  const shown = note ?? data?.note ?? '';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="card day-popup scroll" role="dialog" aria-modal="true" aria-label="تفاصيل اليوم">
        <div className="card-head">
          <h2>{dayLabel(day, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          <button type="button" className="close" aria-label="قفل" onClick={onClose} autoFocus>×</button>
        </div>
        <p className="day-total">{seconds > 0 ? `ذاكرت ${shortHours(seconds)}` : 'مفيش مذاكرة متسجلة'}</p>
        {error && <p className="error" role="alert">{error}</p>}
        {!!data?.sessions.length && (
          <ul className="sessions">
            {data.sessions.map((s) => (
              <li key={s.start}>
                <span>{clock(s.start)} – {clock(s.end)}</span>
                <span className="muted">{s.room}</span>
              </li>
            ))}
          </ul>
        )}
        <h3>المهام اللي خلصت {!!data?.todos.length && <span className="muted">{data.todos.length}</span>}</h3>
        {data && data.todos.length === 0 && <p className="muted">مفيش مهام خلصت في اليوم ده.</p>}
        <ul className="done-list">
          {data?.todos.map((t) => <li key={t.id}>✓ {t.body}</li>)}
        </ul>
        <h3>ملاحظة اليوم</h3>
        <textarea value={shown} maxLength={1000} rows={3} disabled={!data} placeholder="عملت إيه؟ وإيه اللي حصل؟"
          aria-label="ملاحظة اليوم" onChange={(e) => setNote(e.target.value)} />
        <button type="button" className="btn small primary" disabled={!data || shown === data.note}
          onClick={() => void run(() => setDayNote(day, shown)).then((ok) => { if (ok) setNote(null); })}>
          {data && shown === data.note && shown ? 'اتحفظت' : 'احفظ الملاحظة'}
        </button>
      </div>
    </div>
  );
}
