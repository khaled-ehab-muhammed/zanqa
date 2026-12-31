import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';

type Watch = { table: string; filter: string };

type Options<T> = {
  load: () => Promise<T>;
  channel: string | null; // null until we know what to listen to
  watch: Watch[];
  pollMs: number;
};

/**
 * Loads data and keeps it fresh: Realtime events, a safety poll, and a reload when the page comes back.
 * A slow old reply never replaces a newer one. `load` must be stable (useCallback).
 */
export function useLiveData<T>({ load, channel, watch, pollMs }: Options<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [online, setOnline] = useState(true);
  const [fetchedAt, setFetchedAt] = useState(Date.now());
  const latest = useRef(0);
  const watchKey = JSON.stringify(watch);

  const refresh = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const next = await load();
      if (mine !== latest.current) return;
      setData(() => next);
      setFetchedAt(Date.now());
      setError(null);
      setOnline(true);
    } catch (e) {
      if (mine === latest.current) setError(() => e);
    }
  }, [load]);

  useEffect(() => {
    setData(null);
    setError(null);
    void refresh();
    let skipped = 0;
    // A hidden tab polls 6 times less often; Realtime still delivers changes to it.
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'hidden' && ++skipped < 6) return;
      skipped = 0;
      void refresh();
    }, pollMs);
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh(); };
    const onOnline = () => void refresh();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      latest.current++;
      window.clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [refresh, pollMs]);

  useEffect(() => {
    if (!channel) return;
    let timer: number | undefined;
    let closed = false;
    const trigger = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void refresh(), 150);
    };
    const sub = supabase.channel(channel);
    for (const w of JSON.parse(watchKey) as Watch[]) {
      sub.on('postgres_changes', { event: '*', schema: 'public', table: w.table, filter: w.filter }, trigger);
    }
    sub.subscribe((status) => {
      if (closed) return;
      if (status === 'SUBSCRIBED') { setOnline(true); void refresh(); }
      else setOnline(false);
    });
    return () => {
      closed = true;
      window.clearTimeout(timer);
      void supabase.removeChannel(sub);
    };
  }, [channel, watchKey, refresh]);

  return { data, error, online, fetchedAt, refresh };
}
