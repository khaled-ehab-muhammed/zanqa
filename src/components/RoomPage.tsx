import { useState } from 'react';
import { useRoomState } from '../lib/useRoomState';
import { leaveRoom } from '../lib/api';
import { friendlyError } from '../lib/errors';
import { Chat } from './Chat';
import { RoomHeader } from './RoomHeader';
import { RoomBoard } from './RoomBoard';
import { useAvatars } from '../lib/useAvatars';

export function RoomPage({ code, onExit }: { code: string; onExit: () => void }) {
  const { state, fatal, connected, fetchedAt, refresh } = useRoomState(code);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // On narrow screens only one of the two is on screen; on wide screens both are.
  const [tab, setTab] = useState<'board' | 'chat'>('board');
  const [unread, setUnread] = useState(0);
  const avatars = useAvatars(code, state?.members.map((m) => m.user_id).sort().join() ?? '');

  async function act(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  if (fatal) {
    return (
      <div className="card center">
        <p className="error" role="alert">{fatal}</p>
        <button className="btn secondary" onClick={onExit}>رجوع</button>
      </div>
    );
  }
  if (!state) return <p className="center muted" role="status">بنحمّل الروم...</p>;

  return (
    <div className={`room tab-${tab}`}>
      <div className="room-tabs tabs">
        <button type="button" className={tab === 'board' ? 'tab on' : 'tab'} aria-pressed={tab === 'board'}
          onClick={() => setTab('board')}>الترتيب</button>
        <button type="button" className={tab === 'chat' ? 'tab on' : 'tab'} aria-pressed={tab === 'chat'}
          onClick={() => setTab('chat')}>
          الشات {unread > 0 && <span className="unread-badge">{unread > 9 ? '9+' : unread}</span>}
        </button>
      </div>

      <div className="room-main">
      {!connected && <p className="banner" role="status">حصلت مشكلة في الاتصال. بنحاول نرجع...</p>}
      <RoomHeader room={state.room} count={state.members.length} onError={setError} onLeave={() => {
        if (window.confirm('متأكد إنك عايز تسيب الروم؟')) void act(async () => { await leaveRoom(code); onExit(); });
      }} />
      <RoomBoard avatars={avatars} state={state} fetchedAt={fetchedAt} busy={busy} act={act} />
      {error && <p className="error" role="alert">{error}</p>}

      </div>

      <Chat avatars={avatars} code={code} roomId={state.room.id} me={state.me} onUnread={setUnread} />
    </div>
  );
}
