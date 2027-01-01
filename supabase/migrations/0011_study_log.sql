-- Zanqa: personal study history, daily to-do list and day notes. Safe to run more than once.
-- Run it BEFORE publishing the matching website version.
begin;

-- A copy of every study stretch that survives "reset the counter", room clean-up and room deletion.
create table if not exists public.study_log (
  session_id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  room_name text,
  started_at timestamptz not null,
  ended_at timestamptz
);
create index if not exists study_log_user_idx on public.study_log (user_id, started_at);

create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  body text not null check (char_length(body) between 1 and 200),
  done boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists todos_user_day_idx on public.todos (user_id, day);

create table if not exists public.day_notes (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  body text not null check (char_length(body) between 1 and 1000),
  primary key (user_id, day)
);

-- no direct access: everything goes through the functions below
alter table public.study_log enable row level security;
alter table public.todos enable row level security;
alter table public.day_notes enable row level security;
revoke all on public.study_log, public.todos, public.day_notes from anon, authenticated;

create or replace function public.log_session () returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    update public.study_log
       set ended_at = coalesce(old.ended_at, least(now(), old.started_at + interval '3 hours'))
     where session_id = old.id;
    return old;
  end if;
  insert into public.study_log (session_id, user_id, room_name, started_at, ended_at)
  values (new.id, new.user_id, (select name from public.rooms where id = new.room_id), new.started_at, new.ended_at)
  on conflict (session_id) do update set ended_at = excluded.ended_at;
  return new;
end $$;
revoke execute on function public.log_session () from public, anon, authenticated;

drop trigger if exists log_session on public.study_sessions;
create trigger log_session after insert or update or delete on public.study_sessions
  for each row execute function public.log_session();

-- keep what is already there
insert into public.study_log (session_id, user_id, room_name, started_at, ended_at)
select s.id, s.user_id, r.name, s.started_at, s.ended_at
  from public.study_sessions s join public.rooms r on r.id = s.room_id
on conflict (session_id) do nothing;

-- one row per day: studied seconds (two rooms at the same time count once), plan and note marks
create or replace function public.get_study_log (p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_today date := (now() at time zone 'Africa/Cairo')::date;
  v_days jsonb;
  v_streak int;
begin
  if v_user is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 62 then
    raise exception 'BAD_DATE';
  end if;

  select jsonb_agg(jsonb_build_object(
      'day', d.day,
      'seconds', coalesce((
        select floor(sum(extract(epoch from upper(r) - lower(r))))::int
          from unnest((
            select range_agg(tstzrange(greatest(l.started_at, d.s), least(l.stop, d.e)))
              from (select started_at,
                           least(coalesce(ended_at, now()), started_at + interval '3 hours') as stop
                      from public.study_log where user_id = v_user) l
             where l.started_at < d.e and l.stop > d.s)) r), 0),
      'todos', (select count(*) from public.todos t where t.user_id = v_user and t.day = d.day),
      'done', (select count(*) from public.todos t where t.user_id = v_user and t.day = d.day and t.done),
      'noted', exists (select 1 from public.day_notes n where n.user_id = v_user and n.day = d.day)
    ) order by d.day)
    into v_days
    from (select g::date as day,
                 g at time zone 'Africa/Cairo' as s,
                 (g + interval '1 day') at time zone 'Africa/Cairo' as e
            from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') g) d;

  -- consecutive studied days ending today (or yesterday, if today has not started yet)
  with studied as (
    select distinct (started_at at time zone 'Africa/Cairo')::date as day
      from public.study_log where user_id = v_user
  ), runs as (
    select day, day - (row_number() over (order by day))::int as run from studied
  )
  select count(*) into v_streak from runs
   where run = (select run from runs where day >= v_today - 1 order by day desc limit 1);

  return jsonb_build_object('today', v_today, 'streak', coalesce(v_streak, 0), 'days', v_days);
end $$;

create or replace function public.get_day (p_day date) returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare v_user uuid := auth.uid(); v_s timestamptz; v_e timestamptz;
begin
  if v_user is null then raise exception 'NOT_AUTHENTICATED'; end if;
  v_s := p_day::timestamp at time zone 'Africa/Cairo';
  v_e := (p_day + 1)::timestamp at time zone 'Africa/Cairo';
  return jsonb_build_object(
    'sessions', coalesce((
      select jsonb_agg(jsonb_build_object('room', x.room_name, 'start', greatest(x.started_at, v_s),
                                          'end', least(x.stop, v_e)) order by x.started_at)
        from (select room_name, started_at,
                     least(coalesce(ended_at, now()), started_at + interval '3 hours') as stop
                from public.study_log where user_id = v_user) x
       where x.started_at < v_e and x.stop > v_s), '[]'::jsonb),
    'todos', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'body', body, 'done', done) order by created_at, id)
        from public.todos where user_id = v_user and day = p_day), '[]'::jsonb),
    'note', coalesce((select body from public.day_notes where user_id = v_user and day = p_day), ''));
end $$;

create or replace function public.check_day (p_day date) returns void
language plpgsql stable set search_path = public
as $$
declare v_today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_day is null or abs(p_day - v_today) > 366 then raise exception 'BAD_DATE'; end if;
end $$;

create or replace function public.add_todo (p_day date, p_body text) returns void
language plpgsql security definer set search_path = public
as $$
declare v_body text := btrim(coalesce(p_body, ''));
begin
  perform public.check_day(p_day);
  if char_length(v_body) < 1 or char_length(v_body) > 200 then raise exception 'BAD_TODO'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if (select count(*) from public.todos where user_id = auth.uid() and day = p_day) >= 30 then
    raise exception 'TOO_MANY_TODOS';
  end if;
  insert into public.todos (user_id, day, body) values (auth.uid(), p_day, v_body);
end $$;

create or replace function public.set_todo (p_id uuid, p_done boolean) returns void
language sql security definer set search_path = public
as $$ update public.todos set done = p_done where id = p_id and user_id = auth.uid() $$;

create or replace function public.delete_todo (p_id uuid) returns void
language sql security definer set search_path = public
as $$ delete from public.todos where id = p_id and user_id = auth.uid() $$;

create or replace function public.set_day_note (p_day date, p_body text) returns void
language plpgsql security definer set search_path = public
as $$
declare v_body text := btrim(coalesce(p_body, ''));
begin
  perform public.check_day(p_day);
  if char_length(v_body) > 1000 then raise exception 'BAD_TODO'; end if;
  if v_body = '' then
    delete from public.day_notes where user_id = auth.uid() and day = p_day;
  else
    insert into public.day_notes (user_id, day, body) values (auth.uid(), p_day, v_body)
    on conflict (user_id, day) do update set body = excluded.body;
  end if;
end $$;

revoke execute on function public.check_day (date) from public, anon, authenticated;
revoke execute on function public.get_study_log (date, date), public.get_day (date), public.add_todo (date, text),
  public.set_todo (uuid, boolean), public.delete_todo (uuid), public.set_day_note (date, text) from public, anon;
grant execute on function public.get_study_log (date, date), public.get_day (date), public.add_todo (date, text),
  public.set_todo (uuid, boolean), public.delete_todo (uuid), public.set_day_note (date, text) to authenticated;

commit;
