import { useEffect, useState } from 'react';
import { configMissing, supabase } from './lib/supabase';
import { useAuth } from './lib/useAuth';
import { joinRoom } from './lib/api';
import { friendlyError } from './lib/errors';
import { Landing } from './components/Landing';
import { Home } from './components/Home';
import { RoomPage } from './components/RoomPage';
import { Logo } from './components/Logo';
import { AdminPage } from './components/AdminPage';
import { StudyPage } from './components/StudyPage';
import { Avatar } from './components/Avatar';
import { ProfilePage } from './components/ProfilePage';
import { NewPasswordForm } from './components/Auth';
import { ConfirmAccount } from './components/ConfirmAccount';
import { confirmToken } from './lib/confirmLink';
import { Clock } from './components/Clock';

function parseRoute(): string | null {
  const m = location.hash.match(/^#\/room\/([A-Za-z0-9]{6})$/);
  return m ? m[1].toUpperCase() : null;
}

function SetupNotice() {
  return (
    <main className="shell">
      <div className="card">
        <h2>لسه محتاجين نربط Supabase</h2>
        <p>انسخ ملف <code dir="ltr">.env.example</code> باسم <code dir="ltr">.env</code> وحط فيه
          <code dir="ltr"> VITE_SUPABASE_URL</code> و <code dir="ltr">VITE_SUPABASE_ANON_KEY</code>، وبعدين شغّل المشروع تاني.
          التفاصيل في README.md.</p>
      </div>
    </main>
  );
}

export default function App() {
  return configMissing ? <SetupNotice /> : <AppInner />;
}

function AppInner() {
  const {
    authChecked, user, profile, profileError, admin, recovery, emailLinkFailed, endRecovery, rename, pickAvatar, logout,
  } = useAuth();
  const [roomCode, setRoomCode] = useState<string | null>(parseRoute());
  const [hash, setHash] = useState(location.hash);
  const [confirm, setConfirm] = useState(() => confirmToken(location.hash));

  useEffect(() => {
    const onHash = () => {
      setRoomCode(parseRoute());
      setHash(location.hash);
      const token = confirmToken(location.hash);
      if (token) setConfirm(token);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (code: string | null) => { location.hash = code ? `#/room/${code}` : ''; };

  // Someone who signed up from an invite link lands in that room once.
  const invite = user?.user_metadata?.invite;
  useEffect(() => {
    if (!profile || typeof invite !== 'string') return;
    if (!parseRoute()) go(invite);
    void supabase.auth.updateUser({ data: { invite: null } });
  }, [profile, invite]);

  if (!authChecked) return <p className="center muted" role="status">لحظة...</p>;

  if (confirm) return <ConfirmAccount token={confirm} onDone={() => { setConfirm(null); setHash(location.hash); }} />;

  if (!user) {
    const notice = emailLinkFailed ? 'اللينك ده منتهي أو اتستخدم قبل كده. اطلب إيميل جديد.' : undefined;
    return <Landing presetCode={roomCode ?? undefined} notice={notice} />;
  }

  if (recovery) return <NewPasswordForm onDone={endRecovery} />;

  if (!profile) {
    return profileError
      ? (
        <main className="shell">
          <div className="card center">
            <p className="error" role="alert">{profileError}</p>
            <button className="btn secondary" onClick={() => location.reload()}>جرّب تاني</button>
            <button className="link" onClick={() => void logout()}>تسجيل خروج</button>
          </div>
        </main>
      )
      : <p className="center muted" role="status">بنجهّز حسابك...</p>;
  }

  const onAdminPage = admin && hash === '#/admin';

  return (
    <main className="shell app">
      <header className="topbar">
        <a href="#" onClick={(e) => { e.preventDefault(); go(null); }} aria-label="الرئيسية"><Logo size={32} /></a>
        {!onAdminPage && !roomCode && hash !== '#/log' && hash !== '#/profile' && <Clock variant="bar" />}
        <div className="me">
        <a className="btn small ghost" href="#/log">سجلي</a>
        <a className="account-btn" href="#/profile" aria-label={`حسابي: ${profile.display_name}`}>
          <Avatar id={profile.avatar} name={profile.display_name} size={36} />
        </a>
        </div>
      </header>
      <div className="app-body">
        {onAdminPage
          ? <AdminPage />
          : hash === '#/profile'
          ? <ProfilePage name={profile.display_name} email={user.email ?? ''} avatar={profile.avatar ?? 0}
              onRename={rename} onAvatar={pickAvatar} onLogout={() => void logout()} isAdmin={admin} />
          : hash === '#/log'
          ? <StudyPage />
          : roomCode
          ? <RoomGate key={roomCode} code={roomCode} onExit={() => go(null)} />
          : <Home onEnter={go} />}
      </div>
    </main>
  );
}

/** Opening a room link joins the room first (a no-op for people already in it), then shows the room. */
function RoomGate({ code, onExit }: { code: string; onExit: () => void }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let dead = false;
    joinRoom(code).then(() => { if (!dead) setReady(true); }).catch((e) => { if (!dead) setError(friendlyError(e)); });
    return () => { dead = true; };
  }, [code]);

  if (error) {
    return (
      <div className="card center">
        <p className="error" role="alert">{error}</p>
        <button className="btn secondary" onClick={onExit}>رجوع</button>
      </div>
    );
  }
  if (!ready) return <p className="center muted" role="status">بندخّلك الروم...</p>;
  return <RoomPage code={code} onExit={onExit} />;
}
