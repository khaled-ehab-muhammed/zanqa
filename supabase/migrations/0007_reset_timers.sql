-- Zanqa: the room owner can reset everyone's time at any moment.
-- Safe to run more than once. Run it BEFORE publishing the matching website version.
create or replace function public.reset_timers (p_code text)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_room public.rooms;
begin
  if v_user is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_room from public.rooms where code = upper(btrim(coalesce(p_code, ''))) for update;
  if not found or not exists (
    select 1 from public.room_members where room_id = v_room.id and user_id = v_user
  ) then
    raise exception 'ROOM_NOT_FOUND';
  end if;
  if v_room.founder_id <> v_user then raise exception 'NOT_FOUNDER'; end if;

  delete from public.study_sessions where room_id = v_room.id;
  -- counts as activity, and the row change tells everyone's page to refresh right away
  update public.rooms set last_activity_at = now() where id = v_room.id;
end;
$$;

revoke execute on function public.reset_timers (text) from public, anon;
grant execute on function public.reset_timers (text) to authenticated;
