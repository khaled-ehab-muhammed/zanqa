-- Zanqa: limits, one shared membership check, flood-guard fix, scheduler log trim. Safe to run more than once.
begin;

create table if not exists public.join_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists join_attempts_user_idx on public.join_attempts (user_id, at);
alter table public.join_attempts enable row level security;
revoke all on public.join_attempts from anon, authenticated;

-- the room behind a code, only if the caller is signed in and a member of it
create or replace function public.my_room (p_code text) returns public.rooms
language plpgsql stable security definer set search_path = public
as $$
declare v_room public.rooms;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_room from public.rooms where code = upper(btrim(coalesce(p_code, '')));
  if not found or not exists (
    select 1 from public.room_members where room_id = v_room.id and user_id = auth.uid()
  ) then
    raise exception 'ROOM_NOT_FOUND'; -- same error for "no such room" and "not your room"
  end if;
  return v_room;
end $$;
revoke execute on function public.my_room (text) from public, anon, authenticated;

-- a wrong code returns null (an exception would undo the record of the attempt)
create or replace function public.join_room (p_code text) returns text
language plpgsql security definer set search_path = public
as $$
declare v_user uuid := auth.uid(); v_room public.rooms;
begin
  if v_user is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not exists (select 1 from public.profiles where id = v_user) then raise exception 'NO_PROFILE'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  delete from public.join_attempts where at < now() - interval '10 minutes';
  if (select count(*) from public.join_attempts where user_id = v_user) >= 10 then
    raise exception 'TOO_MANY_ATTEMPTS';
  end if;
  select * into v_room from public.rooms where code = upper(btrim(coalesce(p_code, ''))) for update;
  if not found then
    insert into public.join_attempts (user_id) values (v_user);
    return null;
  end if;
  if exists (select 1 from public.room_members where room_id = v_room.id and user_id = v_user) then
    return v_room.code;
  end if;
  if (select count(*) from public.room_members where room_id = v_room.id) >= v_room.max_members then
    raise exception 'ROOM_FULL';
  end if;
  insert into public.room_members (room_id, user_id) values (v_room.id, v_user) on conflict do nothing;
  return v_room.code;
end $$;

-- nobody owns more than 5 rooms at once
create or replace function public.limit_rooms () returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.founder_id::text));
  if (select count(*) from public.rooms where founder_id = new.founder_id) >= 5 then
    raise exception 'TOO_MANY_ROOMS';
  end if;
  return new;
end $$;
revoke execute on function public.limit_rooms () from public, anon, authenticated;
drop trigger if exists limit_rooms on public.rooms;
create trigger limit_rooms before insert on public.rooms for each row execute function public.limit_rooms();

create or replace function public.leave_room (p_code text) returns void
language plpgsql security definer set search_path = public
as $$
declare v_user uuid := auth.uid(); v_room public.rooms; v_next uuid;
begin
  select * into v_room from public.rooms where id = (public.my_room(p_code)).id for update;
  update public.study_sessions set ended_at = now()
   where room_id = v_room.id and user_id = v_user and ended_at is null;
  delete from public.room_members where room_id = v_room.id and user_id = v_user;
  if v_room.founder_id = v_user then
    select user_id into v_next from public.room_members
     where room_id = v_room.id order by joined_at, user_id limit 1;
    if v_next is null then delete from public.rooms where id = v_room.id;
    else update public.rooms set founder_id = v_next where id = v_room.id;
    end if;
  end if;
end $$;

create or replace function public.start_competition (p_code text) returns void
language plpgsql security definer set search_path = public
as $$
declare v_room public.rooms;
begin
  select * into v_room from public.rooms where id = (public.my_room(p_code)).id for update;
  if v_room.founder_id <> auth.uid() then raise exception 'NOT_FOUNDER'; end if;
  if v_room.status <> 'waiting' then raise exception 'ALREADY_STARTED'; end if;
  if (select count(*) from public.room_members where room_id = v_room.id) < 2 then
    raise exception 'NEED_TWO_MEMBERS';
  end if;
  update public.rooms set status = 'active', started_at = now() where id = v_room.id;
end $$;

create or replace function public.start_timer (p_code text) returns void
language plpgsql security definer set search_path = public
as $$
declare v_room public.rooms := public.my_room(p_code);
begin
  if v_room.status <> 'active' then raise exception 'NOT_STARTED'; end if;
  insert into public.study_sessions (room_id, user_id) values (v_room.id, auth.uid());
exception when unique_violation then
  null; -- already studying
end $$;

create or replace function public.pause_timer (p_code text) returns void
language plpgsql security definer set search_path = public
as $$
declare v_room public.rooms := public.my_room(p_code);
begin
  update public.study_sessions set ended_at = now()
   where room_id = v_room.id and user_id = auth.uid() and ended_at is null;
end $$;

create or replace function public.reset_timers (p_code text) returns void
language plpgsql security definer set search_path = public
as $$
declare v_room public.rooms;
begin
  select * into v_room from public.rooms where id = (public.my_room(p_code)).id for update;
  if v_room.founder_id <> auth.uid() then raise exception 'NOT_FOUNDER'; end if;
  delete from public.study_sessions where room_id = v_room.id;
  update public.rooms set last_activity_at = now() where id = v_room.id;
end $$;

create or replace function public.send_message (p_code text, p_body text) returns void
language plpgsql security definer set search_path = public
as $$
declare v_room public.rooms := public.my_room(p_code); v_body text := btrim(coalesce(p_body, ''));
begin
  if char_length(v_body) < 1 or char_length(v_body) > 300 then raise exception 'EMPTY_MESSAGE'; end if;
  -- one message at a time per person, so requests sent together cannot slip past the limit
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if (select count(*) from public.room_messages
       where room_id = v_room.id and user_id = auth.uid()
         and created_at > now() - interval '5 seconds') >= 5 then
    raise exception 'RATE_LIMIT';
  end if;
  insert into public.room_messages (room_id, user_id, body) values (v_room.id, auth.uid(), v_body);
end $$;

select cron.schedule('zanqa-cron-log', '30 3 * * *',
  $$delete from cron.job_run_details where start_time < now() - interval '7 days'$$);

commit;
