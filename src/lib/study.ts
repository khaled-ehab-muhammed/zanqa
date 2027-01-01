import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import { friendlyError } from './errors';

export type DaySummary = { day: string; seconds: number; done: number; noted: boolean };
export type StudyLog = { today: string; streak: number; days: DaySummary[] };
export type Todo = { id: string; body: string; done: boolean };
export type DayDetail = { sessions: { room: string | null; start: string; end: string }[]; todos: Todo[]; note: string };

async function rpc<T = void>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const getStudyLog = (from: string, to: string) => rpc<StudyLog>('get_study_log', { p_from: from, p_to: to });
export const getTodos = () => rpc<Todo[]>('get_todos', {});
export const addTodo = (body: string) => rpc('add_todo', { p_body: body });
export const clearTodos = () => rpc('clear_todos', {});
export const setTodo = (id: string, done: boolean) => rpc('set_todo', { p_id: id, p_done: done });
export const deleteTodo = (id: string) => rpc('delete_todo', { p_id: id });
export const setDayNote = (day: string, body: string) => rpc('set_day_note', { p_day: day, p_body: body });

/** One day's sessions, finished tasks and note. `run` performs a change and then reloads the day. */
export function useDay(day: string) {
  const [data, setData] = useState<(DayDetail & { day: string }) | null>(null);
  const [error, setError] = useState('');
  const wanted = useRef(day);
  wanted.current = day;

  const load = useCallback(async () => {
    try {
      const d = await rpc<DayDetail>('get_day', { p_day: day });
      if (wanted.current === day) { setData({ ...d, day }); setError(''); }
    } catch (e) {
      if (wanted.current === day) setError(friendlyError(e));
    }
  }, [day]);

  useEffect(() => { void load(); }, [load]);

  const run = useCallback(async (change: () => Promise<unknown>) => {
    try {
      await change();
      await load();
      return true;
    } catch (e) {
      setError(friendlyError(e));
      return false;
    }
  }, [load]);

  return { data: data?.day === day ? data : null, error, run };
}
