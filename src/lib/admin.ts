import { supabase } from './supabase';

async function rpc<T = void>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export type Stats = {
  db_bytes: number; users: number; active_30d: number; banned: number;
  rooms: number; messages: number; studying: number;
};
export type AdminUser = {
  id: string; email: string | null; name: string | null; created_at: string; last_sign_in_at: string | null;
  confirmed: boolean; banned: boolean; admin: boolean; rooms: number; seconds: number;
};
export type AdminRoom = {
  code: string; name: string; status: 'waiting' | 'active'; last_activity_at: string; messages: number;
  members: { id: string; name: string; founder: boolean }[];
};
export type AdminMessage = { id: string; name: string; body: string; created_at: string };

export const isAdmin = () => rpc<boolean>('is_admin');
export const getStats = () => rpc<Stats>('admin_stats');
export const getUsers = () => rpc<AdminUser[]>('admin_users');
export const getRooms = () => rpc<AdminRoom[]>('admin_rooms');
export const getRoomMessages = (code: string) => rpc<AdminMessage[]>('admin_messages', { p_code: code });
export const setBan = (user: string, ban: boolean) => rpc('admin_set_ban', { p_user: user, p_ban: ban });
export const deleteUser = (user: string) => rpc('admin_delete_user', { p_user: user });
export const kick = (code: string, user: string) => rpc('admin_kick', { p_code: code, p_user: user });
export const deleteRoom = (code: string) => rpc('admin_delete_room', { p_code: code });
export const deleteMessage = (id: string) => rpc('admin_delete_message', { p_id: id });
