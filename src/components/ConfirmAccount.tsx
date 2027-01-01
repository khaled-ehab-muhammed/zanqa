import { useState } from 'react';
import { confirmEmail } from '../lib/auth';
import { friendlyError, isNetworkError } from '../lib/errors';
import { Logo } from './Logo';

/** Opened from the activation email. Nothing is activated until the button is pressed. */
export function ConfirmAccount({ token, onDone }: { token: string; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dead, setDead] = useState(false);

  async function activate() {
    if (busy) return;
    setBusy(true);
    setError('');
    // take the one-time token out of the address bar before signing in
    history.replaceState(null, '', location.pathname);
    try {
      await confirmEmail(token);
      onDone();
    } catch (e) {
      if (isNetworkError(e)) setError(friendlyError(e));
      else setDead(true);
      setBusy(false);
    }
  }

  return (
    <main className="shell">
      <div className="card form center confirm-card">
        <Logo size={44} />
        {dead ? (
          <>
            <p className="error" role="alert">اللينك ده منتهي أو اتستخدم قبل كده.</p>
            <p className="muted">لو فعّلت حسابك خلاص، سجّل دخول عادي. ولو لأ، حاول تسجّل دخول وهيظهرلك زرار تبعت بيه إيميل جديد.</p>
            <button type="button" className="btn secondary" onClick={onDone}>روح لتسجيل الدخول</button>
          </>
        ) : (
          <>
            <h2>فاضل خطوة واحدة</h2>
            <p>دوس على الزرار عشان تفعّل حسابك وتدخل الزنقة.</p>
            {error && <p className="error" role="alert">{error}</p>}
            <button type="button" className="btn primary big" disabled={busy} onClick={() => void activate()}>
              {busy ? 'بنفعّل...' : 'تفعيل'}
            </button>
          </>
        )}
      </div>
    </main>
  );
}
