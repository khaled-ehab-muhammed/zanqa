-- Zanqa: a picked avatar for each person (0 = first letter of the name). Safe to run more than once.
-- Run it BEFORE publishing the matching website version.
begin;

alter table public.profiles add column if not exists avatar smallint not null default 0
  check (avatar between 0 and 12);

create or replace function public.set_avatar (p_avatar int) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_avatar is null or p_avatar < 0 or p_avatar > 12 then raise exception 'BAD_AVATAR'; end if;
  update public.profiles set avatar = p_avatar, updated_at = now() where id = auth.uid();
end $$;

-- avatars of the people in a room, for its members only
create or replace function public.get_room_avatars (p_code text) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare v_room public.rooms := public.my_room(p_code);
begin
  return coalesce((
    select jsonb_object_agg(p.id, p.avatar)
      from public.room_members m join public.profiles p on p.id = m.user_id
     where m.room_id = v_room.id), '{}'::jsonb);
end $$;

revoke execute on function public.set_avatar (int), public.get_room_avatars (text) from public, anon;
grant execute on function public.set_avatar (int), public.get_room_avatars (text) to authenticated;

commit;
