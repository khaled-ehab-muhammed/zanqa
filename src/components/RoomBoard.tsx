import { useEffect, useState } from 'react';
import { pauseTimer, resetTimers, startCompetition, startTimer } from '../lib/api';
import { formatDuration, liveSeconds, overCap, rankMembers } from '../lib/time';
import type { RoomState } from '../lib/types';
import { Avatar } from './Avatar';

type Props = {
  state: RoomState;
  fetchedAt: number;
  busy: boolean;
  act: (fn: () => Promise<void>) => Promise<void>;
  avatars: Record<string, number>;
};

/** Waiting card or my timer, then the ranking. */
export function RoomBoard({ state, fetchedAt, busy, act, avatars }: Props) {
  const [now, setNow] = useState(Date.now());
  // 1s ticker for display only; the truth always comes from server timestamps.
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const { room } = state;
  const code = room.code;
  const since = now - fetchedAt;
  const ranked = rankMembers(state.members.map((m) => ({
    ...m, live: liveSeconds(m, since) - overCap(m.active_started_at, state.server_now, since),
  })));
  const me = ranked.find((m) => m.user_id === state.me);
  const isFounder = room.founder_id === state.me;
  const active = room.status === 'active';

  return (
    <>
      {!active && (
        <section className="card center">
          <p className="status">مستنيين باقي الشلة...</p>
          {isFounder ? (
            <>
              <button className="btn primary big" disabled={busy || ranked.length < 2}
                onClick={() => act(() => startCompetition(code))}>ابدأ الزنقة</button>
              {ranked.length < 2 && <p className="muted">محتاجين صاحب واحد على الأقل عشان نبدأ</p>}
            </>
          ) : (
            <p className="muted">مستنيين صاحب الروم يبدأ الزنقة</p>
          )}
        </section>
      )}

      {active && me && (
        <section className="card center timer-card">
          <p className="status">
            {me.studying ? 'إنت بتذاكر دلوقتي' : me.has_started ? 'وقفت التايمر — خد نفسك وارجع' : 'الزنقة بدأت!'}
          </p>
          <div className="timer" dir="ltr" aria-live="off">{formatDuration(me.live)}</div>
          {me.studying ? (
            <button className="btn secondary big" disabled={busy} onClick={() => act(() => pauseTimer(code))}>وقّف التايمر</button>
          ) : (
            <button className="btn primary big" disabled={busy} onClick={() => act(() => startTimer(code))}>
              {me.has_started ? 'كمّل مذاكرة' : 'ابدأ المذاكرة'}
            </button>
          )}
          <p className="muted hint">أطول قعدة <b>3 ساعات</b>. بعدها التايمر بيقف، دوس «كمّل مذاكرة» ووقتك بيتجمع.</p>
        </section>
      )}

      <section className="card board-card" aria-label="الترتيب">
        <div className="card-head">
          <h2>{active ? 'الترتيب' : 'الأعضاء'}</h2>
          {active && isFounder && (
            <button type="button" className="btn small reset" disabled={busy} onClick={() => {
              if (window.confirm('هتصفّر وقت كل الأعضاء ومش هيرجع. متأكد؟')) void act(() => resetTimers(code));
            }}>↺ صفّر العداد</button>
          )}
        </div>
        <ol className="board scroll">
          {ranked.map((m, i) => (
            <li key={m.user_id} className={m.studying ? 'row-item studying' : 'row-item'}>
              <span className="rank">{active ? i + 1 : '•'}</span>
              <span className="who">
                <Avatar id={avatars[m.user_id]} name={m.display_name} size={28} />
                {m.display_name}
                {m.user_id === state.me && <span className="tag">إنت</span>}
                {m.is_founder && <span className="tag">صاحب الروم</span>}
              </span>
              {active && (
                <>
                  <span className="badge">{m.studying ? 'بيذاكر دلوقتي' : m.has_started ? 'واقف' : 'لسه ما بدأش'}</span>
                  <span className="time" dir="ltr">{formatDuration(m.live)}</span>
                </>
              )}
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
