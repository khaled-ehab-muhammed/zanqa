import { useState, type FormEvent } from 'react';
import { changePassword } from '../lib/auth';
import { friendlyError } from '../lib/errors';
import { AVATAR_COUNT, Avatar } from './Avatar';

type Props = {
  name: string;
  email: string;
  avatar: number;
  onRename: (name: string) => Promise<void>;
  onAvatar: (avatar: number) => Promise<void>;
  onLogout: () => void;
  isAdmin: boolean;
};

export function ProfilePage({ name, email, avatar, onRename, onAvatar, onLogout, isAdmin }: Props) {
  const [draft, setDraft] = useState(name);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);

  async function run(fn: () => Promise<void>, done: string) {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ text: done });
    } catch (e) {
      const raw = e instanceof Error ? e.message : '';
      setMsg({ text: /invalid login credentials/i.test(raw) ? 'الباسورد الحالي غلط' : friendlyError(e), bad: true });
    } finally {
      setBusy(false);
    }
  }

  function savePassword(e: FormEvent) {
    e.preventDefault();
    if (next !== again) { setMsg({ text: 'الباسورد الجديد مش متطابق', bad: true }); return; }
    void run(async () => {
      await changePassword(email, current, next);
      setCurrent(''); setNext(''); setAgain('');
    }, 'الباسورد اتغيّر');
  }

  return (
    <div className="profile scroll">
      <div className="study-head">
        <h2>حسابي</h2>
        <a className="btn small ghost" href="#">رجوع</a>
      </div>
      {msg && <p className={msg.bad ? 'error toast' : 'banner toast'} role={msg.bad ? 'alert' : 'status'}>{msg.text}</p>}

      <section className="card profile-who">
        <Avatar id={avatar} name={name} size={84} />
        <p className="account-name">{name}</p>
        <p className="muted account-mail" dir="ltr">{email}</p>
      </section>

      <section className="card">
        <h3>الصورة</h3>
        <div className="avatar-grid">
          {Array.from({ length: AVATAR_COUNT + 1 }, (_, i) => (
            <button key={i} type="button" className={i === avatar ? 'avatar-pick on' : 'avatar-pick'} disabled={busy}
              aria-pressed={i === avatar} aria-label={i ? `صورة ${i}` : 'أول حرف من اسمك'}
              onClick={() => void run(() => onAvatar(i), 'الصورة اتغيّرت')}>
              <Avatar id={i} name={name} size={48} />
            </button>
          ))}
        </div>
      </section>

      <form className="card form" onSubmit={(e) => { e.preventDefault(); void run(() => onRename(draft.trim()), 'الاسم اتغيّر'); }}>
        <h3>الاسم</h3>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} minLength={2} maxLength={24} required aria-label="الاسم" />
        <button className="btn small primary" disabled={busy || draft.trim() === name}>احفظ الاسم</button>
      </form>

      <form className="card form" onSubmit={savePassword}>
        <h3>تغيير الباسورد</h3>
        <input type="email" value={email} readOnly hidden autoComplete="username" />
        <label>الباسورد الحالي
          <input type="password" dir="ltr" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
        </label>
        <label>الباسورد الجديد (8 حروف على الأقل)
          <input type="password" dir="ltr" autoComplete="new-password" minLength={8} required value={next} onChange={(e) => setNext(e.target.value)} />
        </label>
        <label>اكتب الجديد تاني
          <input type="password" dir="ltr" autoComplete="new-password" minLength={8} required value={again} onChange={(e) => setAgain(e.target.value)} />
        </label>
        <button className="btn small secondary" disabled={busy}>غيّر الباسورد</button>
      </form>

      {isAdmin && <a className="btn ghost" href="#/admin">لوحة الأدمن</a>}
      <button type="button" className="btn reset" onClick={onLogout}>تسجيل خروج</button>
    </div>
  );
}
