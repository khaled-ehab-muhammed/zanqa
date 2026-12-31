import { useCallback, useState } from 'react';
import { getRoomState } from './api';
import { errorCode, friendlyError } from './errors';
import { useLiveData } from './useLiveData';
import type { RoomState } from './types';

export function useRoomState(code: string) {
  const load = useCallback(() => getRoomState(code), [code]);
  const roomId = useRoomId(code);
  const { data: state, error, online, fetchedAt, refresh } = useLiveData<RoomState>({
    load,
    channel: roomId.value ? `room-${roomId.value}` : null,
    watch: roomId.value
      ? [
        { table: 'study_sessions', filter: `room_id=eq.${roomId.value}` },
        { table: 'room_members', filter: `room_id=eq.${roomId.value}` },
        { table: 'rooms', filter: `id=eq.${roomId.value}` },
      ]
      : [],
    pollMs: 10_000,
  });
  if (state && state.room.id !== roomId.value) roomId.set(state.room.id);

  const gone = errorCode(error) === 'ROOM_NOT_FOUND' || errorCode(error) === 'NOT_AUTHENTICATED';
  return {
    state,
    fatal: error && gone ? friendlyError(error) : null,
    connected: online && !error, // network trouble: keep showing the last known state and retry
    fetchedAt,
    refresh,
  };
}

/** The room id is only known after the first load; remember it per room code. */
function useRoomId(code: string) {
  const [saved, setSaved] = useState<{ code: string; id: string } | null>(null);
  return { value: saved?.code === code ? saved.id : null, set: (id: string) => setSaved({ code, id }) };
}
