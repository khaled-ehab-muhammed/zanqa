-- Zanqa: automatic clean-up + 3-hour cap on a running timer.
-- Needs: Supabase Dashboard -> Integrations -> Cron enabled. Safe to run more than once.
--   * a running timer stops at 3 hours (the person presses "continue" to go on)
--   * chat messages older than 12 hours are deleted
--   * a room with no study and no chat for 7 days is deleted with all its data
begin;

-- remember the last activity of each room (old messages get deleted, so they can't tell us)
do $$ begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'rooms' and column_name = 'last_activity_at') then
    alter table public.rooms add column last_activity_at timestamptz not null default now();
    update public.rooms r set last_activity_at = greatest(
      r.created_at,
      (select max(coalesce(s.ended_at, s.started_at)) from public.study_sessions s where s.room_id = r.id),
      (select max(m.created_at) from public.room_messages m where m.room_id = r.id));
  end if;
end $$;

create or replace function public.touch_room ()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  update public.rooms set last_activity_at = now() where id = new.room_id;
  return new;
end;
$$;

drop trigger if exists touch_room_on_session on public.study_sessions;
create trigger touch_room_on_session after insert or update on public.study_sessions
  for each row execute function public.touch_room();

drop trigger if exists touch_room_on_message on public.room_messages;
create trigger touch_room_on_message after insert on public.room_messages
  for each row execute function public.touch_room();

drop trigger if exists touch_room_on_join on public.room_members;
create trigger touch_room_on_join after insert on public.room_members
  for each row execute function public.touch_room();

create or replace function public.cleanup_zanqa ()
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  update public.study_sessions
     set ended_at = started_at + interval '3 hours'
   where ended_at is null and started_at < now() - interval '3 hours';

  delete from public.room_messages where created_at < now() - interval '12 hours';

  delete from public.rooms r
   where r.last_activity_at < now() - interval '7 days'
     and not exists (select 1 from public.study_sessions s
                      where s.room_id = r.id and s.ended_at is null);
end;
$$;

revoke execute on function public.cleanup_zanqa (), public.touch_room () from public, anon, authenticated;

-- every 5 minutes, so the 3-hour cap is accurate
select cron.schedule('zanqa-cleanup', '*/5 * * * *', 'select public.cleanup_zanqa()');

-- run once now
select public.cleanup_zanqa();

commit;
