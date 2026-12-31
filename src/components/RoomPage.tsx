import { useState } from 'react';
import { useRoomState } from '../lib/useRoomState';
import { leaveRoom } from '../lib/api';
import { friendlyError } from '../lib/errors';
import { Chat } from './Chat';
import { RoomHeader } from './RoomHeader';
import { RoomBoard } from './RoomBoard';

export function RoomPage({ code, onExit }: { code: string; onExit: () => void }) {
  const { state, fatal, connected, fetchedAt, refresh } = useRoomState(code);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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
    <div className="stack">
      {!connected && <p className="banner" role="status">حصلت مشكلة في الاتصال. بنحاول نرجع...</p>}
      <RoomHeader room={state.room} count={state.members.length} onError={setError} />
      <RoomBoard state={state} fetchedAt={fetchedAt} busy={busy} act={act} />
      <Chat code={code} roomId={state.room.id} me={state.me} />

      {error && <p className="error" role="alert">{error}</p>}

      <button className="link danger" onClick={() => {
        if (window.confirm('متأكد إنك عايز تسيب الروم؟')) void act(async () => { await leaveRoom(code); onExit(); });
      }}>سيب الروم</button>
    </div>
  );
}
