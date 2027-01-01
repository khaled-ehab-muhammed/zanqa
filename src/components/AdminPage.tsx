import { useCallback, useEffect, useState } from 'react';
import * as api from '../lib/admin';
import { friendlyError } from '../lib/errors';
import { formatDuration } from '../lib/time';

const DB_LIMIT_MB = 500;
const MAU_LIMIT = 50_000;

const date = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', timeZone: 'Africa/Cairo' }) : 'عمره ما دخل';

export function AdminPage() {
  const [tab, setTab] = useState<'users' | 'rooms'>('users');
  const [stats, setStats] = useState<api.Stats | null>(null);
  const [users, setUsers] = useState<api.AdminUser[]>([]);
  const [rooms, setRooms] = useState<api.AdminRoom[]>([]);
  const [chat, setChat] = useState<{ code: string; list: api.AdminMessage[] } | null>(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [s, u, r] = await Promise.all([api.getStats(), api.getUsers(), api.getRooms()]);
    setStats(s);
    setUsers(u);
    setRooms(r);
  }, []);

  useEffect(() => { load().catch((e) => setError(friendlyError(e))); }, [load]);

  /** Runs one action (after an optional confirmation), then reloads everything. */
  async function act(question: string | null, fn: () => Promise<unknown>) {
    if (busy || (question && !window.confirm(question))) return;
    setBusy(true);
    setError('');
    try {
      await fn();
      await load();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  const openChat = async (code: string) => setChat({ code, list: await api.getRoomMessages(code) });

  const q = search.trim().toLowerCase();
  const shown = users.filter((u) => !q || `${u.name ?? ''} ${u.email ?? ''}`.toLowerCase().includes(q));
  const mb = stats ? stats.db_bytes / 1024 / 1024 : 0;

  return (
    <div className="admin">
      {stats && (
        <section className="stats">
          <div className="card stat"><span>قاعدة البيانات</span><b dir="ltr">{mb.toFixed(1)} / {DB_LIMIT_MB} MB</b>
            <meter min={0} max={DB_LIMIT_MB} value={mb} /></div>
          <div className="card stat"><span>دخلوا آخر 30 يوم</span><b dir="ltr">{stats.active_30d} / {MAU_LIMIT.toLocaleString('en')}</b>
            <meter min={0} max={MAU_LIMIT} value={stats.active_30d} /></div>
          <div className="card stat"><span>المستخدمين</span><b>{stats.users}</b><small>محظور: {stats.banned}</small></div>
          <div className="card stat"><span>الرومات</span><b>{stats.rooms}</b><small>رسايل: {stats.messages}</small></div>
          <div className="card stat"><span>بيذاكروا دلوقتي</span><b>{stats.studying}</b></div>
          <div className="card stat"><span>باقي الموارد</span>
            <a href="https://supabase.com/dashboard/org/_/usage" target="_blank" rel="noreferrer">استهلاك Supabase</a>
            <a href="https://vercel.com/dashboard/usage" target="_blank" rel="noreferrer">استهلاك Vercel</a></div>
        </section>
      )}

      <div className="tabs">
        <button type="button" className={tab === 'users' ? 'tab on' : 'tab'} onClick={() => setTab('users')}>المستخدمين</button>
        <button type="button" className={tab === 'rooms' ? 'tab on' : 'tab'} onClick={() => setTab('rooms')}>الرومات</button>
        <button type="button" className="tab" disabled={busy} onClick={() => void act(null, async () => setChat(null))}>↻ حدّث</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      {tab === 'users' && (
        <section className="card admin-box">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="دوّر بالاسم أو الإيميل" aria-label="بحث" />
          <ul className="admin-list scroll">
            {shown.map((u) => (
              <li key={u.id} className="admin-row">
                <div className="admin-info">
                  <b>{u.name ?? 'لسه من غير اسم'}</b>
                  {u.admin && <span className="tag">أدمن</span>}
                  {u.banned && <span className="tag bad">محظور</span>}
                  {!u.confirmed && <span className="tag">مش مفعّل</span>}
                  <span className="muted" dir="ltr">{u.email}</span>
                  <span className="muted">سجّل {date(u.created_at)} · آخر دخول {date(u.last_sign_in_at)} · رومات {u.rooms} · مذاكرة {formatDuration(u.seconds)}</span>
                </div>
                {!u.admin && (
                  <div className="row">
                    <button type="button" className="btn small ghost" disabled={busy} onClick={() => void act(
                      u.banned ? null : `تحظر ${u.name ?? u.email}؟ هيخرج من كل الرومات.`, () => api.setBan(u.id, !u.banned))}>
                      {u.banned ? 'فك الحظر' : 'احظر'}
                    </button>
                    <button type="button" className="btn small reset" disabled={busy} onClick={() => void act(
                      `تمسح حساب ${u.name ?? u.email} نهائي؟ مفيش رجوع.`, () => api.deleteUser(u.id))}>امسح</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === 'rooms' && (
        <section className="card admin-box">
          <ul className="admin-list scroll">
            {rooms.length === 0 && <li className="muted">مفيش رومات.</li>}
            {rooms.map((r) => (
              <li key={r.code} className="admin-row">
                <div className="admin-info">
                  <b>{r.name}</b> <span className="tag" dir="ltr">{r.code}</span>
                  <span className="muted">آخر نشاط {date(r.last_activity_at)} · رسايل {r.messages}</span>
                </div>
                <div className="row">
                  <button type="button" className="btn small ghost" disabled={busy}
                    onClick={() => (chat?.code === r.code ? setChat(null) : void act(null, () => openChat(r.code)))}>
                    {chat?.code === r.code ? 'اقفل الشات' : 'الشات'}
                  </button>
                  <button type="button" className="btn small reset" disabled={busy}
                    onClick={() => void act(`تمسح روم "${r.name}" بكل اللي فيها؟`, () => api.deleteRoom(r.code))}>امسح الروم</button>
                </div>
                <div className="chips">
                  {r.members.map((m) => (
                    <span key={m.id} className="chip">
                      {m.name}{m.founder && ' (صاحب الروم)'}
                      <button type="button" aria-label={`اطرد ${m.name}`} disabled={busy}
                        onClick={() => void act(`تطرد ${m.name} من الروم؟`, () => api.kick(r.code, m.id))}>×</button>
                    </span>
                  ))}
                </div>
                {chat?.code === r.code && (
                  <ul className="admin-chat">
                    {chat.list.length === 0 && <li className="muted">مفيش رسايل.</li>}
                    {chat.list.map((g) => (
                      <li key={g.id}>
                        <span><b>{g.name}:</b> <bdi>{g.body}</bdi></span>
                        <button type="button" className="link danger" disabled={busy} onClick={() => void act('تمسح الرسالة؟',
                          async () => { await api.deleteMessage(g.id); await openChat(r.code); })}>امسح</button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
