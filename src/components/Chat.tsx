import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useChat } from '../lib/useChat';
import { sendMessage } from '../lib/api';
import { friendlyError } from '../lib/errors';
import { useChatAlerts } from '../lib/chatAlerts';
import { Avatar } from './Avatar';

type Props = { code: string; roomId: string; me: string; onUnread: (n: number) => void; avatars: Record<string, number> };

export function Chat({ code, roomId, me, onUnread, avatars }: Props) {
  const { messages, loaded, refresh } = useChat(code, roomId);
  const card = useRef<HTMLElement>(null);
  const { unread, soundOn, toggleSound, perm, enableNotifications } = useChatAlerts(messages, loaded, me, card);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const list = useRef<HTMLOListElement>(null);

  const last = messages[messages.length - 1];
  const nearBottom = useRef(true);
  const [newBelow, setNewBelow] = useState(false);

  function toBottom() {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
    nearBottom.current = true;
    setNewBelow(false);
  }

  // Follow new messages only while the reader is at the bottom; otherwise offer a button and stay put.
  useEffect(() => {
    if (!last) return;
    if (nearBottom.current || last.user_id === me) toBottom();
    else setNewBelow(true);
  }, [last?.id]);

  // The list changes size when its tab is shown or the window resizes: stay at the bottom if we were there.
  useEffect(() => {
    const el = list.current;
    if (!el || !('ResizeObserver' in window)) return;
    const ro = new ResizeObserver(() => { if (nearBottom.current) el.scrollTop = el.scrollHeight; });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => { onUnread(unread); }, [unread, onUnread]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setError('');
    try {
      await sendMessage(code, body);
      setText('');
      await refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(msg.includes('RATE_LIMIT') ? 'براحة شوية، استنى ثانية' : friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' });

  return (
    <section className="card chat-card" aria-label="الشات" ref={card}>
      <div className="chat-head">
      <h2 className="chat-title">
        الشات
        {unread > 0 && (
          <span className="unread-badge" role="status" aria-label={`${unread} رسايل جديدة`}>{unread > 9 ? '9+' : unread}</span>
        )}
      </h2>
      <div className="chat-tools">
        <button type="button" className="btn small ghost" onClick={toggleSound} aria-pressed={soundOn}>
          {soundOn ? 'الصوت: شغال' : 'الصوت: مقفول'}
        </button>
        {perm === 'default' && (
          <button type="button" className="btn small ghost" onClick={() => void enableNotifications()}>فعّل التنبيهات</button>
        )}
        {perm === 'denied' && <span className="muted">التنبيهات مقفولة من المتصفح</span>}
      </div>
      </div>
      <p className="muted">الرسايل بتتمسح بعد 12 ساعة.</p>
      <div className="chat-wrap">
      <ol className="chat-list scroll" ref={list} aria-live="polite"
        onScroll={(e) => {
          const el = e.currentTarget;
          if (!el.clientHeight) return; // hidden tab
          nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
          if (nearBottom.current) setNewBelow(false);
        }}>
        {messages.length === 0 && <li className="muted">مفيش رسايل لسه — ابدأ انت.</li>}
        {messages.map((m) => (
          <li key={m.id} className={m.user_id === me ? 'msg mine' : 'msg'}>
            <span className="msg-name">{m.user_id !== me && <Avatar id={avatars[m.user_id]} name={m.display_name} size={20} />}{m.user_id === me ? 'إنت' : m.display_name}<span className="msg-time">{time(m.created_at)}</span></span>
            <p className="msg-body" dir="auto">{m.body}</p>
          </li>
        ))}
      </ol>
      {newBelow && <button type="button" className="btn small secondary new-below" onClick={toBottom}>رسايل جديدة ↓</button>}
      </div>
      <form className="chat-form" onSubmit={submit}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300}
          placeholder="اكتب رسالة..." aria-label="اكتب رسالة" autoComplete="off" />
        <button className="btn secondary" disabled={busy || !text.trim()}>ابعت</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
