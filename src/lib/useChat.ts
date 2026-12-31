import { useCallback } from 'react';
import { getMessages } from './api';
import { useLiveData } from './useLiveData';
import type { ChatMessage } from './types';

const NONE: ChatMessage[] = [];

/** Chat messages kept fresh. Load errors are ignored here: the room shows connection problems. */
export function useChat(code: string, roomId: string) {
  const load = useCallback(() => getMessages(code), [code]);
  const { data, refresh } = useLiveData<ChatMessage[]>({
    load,
    channel: `chat-${roomId}`,
    watch: [{ table: 'room_messages', filter: `room_id=eq.${roomId}` }],
    pollMs: 8_000,
  });
  return { messages: data ?? NONE, loaded: data !== null, refresh };
}
