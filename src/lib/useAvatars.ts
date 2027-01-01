import { useEffect, useState } from 'react';
import { getRoomAvatars } from './api';

/** user id -> avatar number for the people in a room. Reloads when someone joins or leaves. */
export function useAvatars(code: string, memberIds: string): Record<string, number> {
  const [map, setMap] = useState<Record<string, number>>({});
  useEffect(() => {
    let dead = false;
    getRoomAvatars(code).then((m) => { if (!dead) setMap(m); }).catch(() => { /* names still show without pictures */ });
    return () => { dead = true; };
  }, [code, memberIds]);
  return map;
}
