-- Zanqa: one general to-do list. A task is recorded on the day it gets done, not on a planned day.
-- Safe to run more than once. Run it after 0011 and before publishing the matching website version.
begin;

alter table public.todos add column if not exists done_at timestamptz;
alter table public.todos add column if not exists hidden boolean not null default false; -- cleared from the list, kept in history
alter table public.todos alter column day set default (now() at time zone 'Africa/Cairo')::date; -- no longer used
update public.todos set done_at = (day + time '12:00') at time zone 'Africa/Cairo' where done and done_at is null;
create index if not exists todos_done_idx on public.todos (user_id, done_at);

drop function if exists public.add_todo (date, text);

-- open tasks, plus the ones finished today
create or replace function public.get_todos () returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', id, 'body', body, 'done', done) order by created_at, id)
      from public.todos
     where user_id = auth.uid() and not hidden
       and (not done or (done_at at time zone 'Africa/Cairo')::date = (now() at time zone 'Africa/Cairo')::date)
  ), '[]'::jsonb);
end $$;

create or replace function public.add_todo (p_body text) returns void
language plpgsql security definer set search_path = public
as $$
declare v_body text := btrim(coalesce(p_body, ''));
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if char_length(v_body) < 1 or char_length(v_body) > 200 then raise exception 'BAD_TODO'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if (select count(*) from public.todos where user_id = auth.uid() and not done and not hidden) >= 50 then
    raise exception 'TOO_MANY_TODOS';
  end if;
  insert into public.todos (user_id, body) values (auth.uid(), v_body);
end $$;

create or replace function public.set_todo (p_id uuid, p_done boolean) returns void
language sql security definer set search_path = public
as $$
  update public.todos set done = p_done, done_at = case when p_done then coalesce(done_at, now()) end
   where id = p_id and user_id = auth.uid()
$$;

-- empties the list; finished tasks stay in the calendar
create or replace function public.clear_todos () returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  delete from public.todos where user_id = auth.uid() and not done;
  update public.todos set hidden = true where user_id = auth.uid();
end $$;

revoke execute on function public.get_todos (), public.add_todo (text), public.clear_todos () from public, anon;
grant execute on function public.get_todos (), public.add_todo (text), public.clear_todos () to authenticated;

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
      'done', (select count(*) from public.todos t where t.user_id = v_user and t.done_at >= d.s and t.done_at < d.e),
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
      select jsonb_agg(jsonb_build_object('id', id, 'body', body, 'done', done) order by done_at, id)
        from public.todos where user_id = v_user and done_at >= v_s and done_at < v_e), '[]'::jsonb),
    'note', coalesce((select body from public.day_notes where user_id = v_user and day = p_day), ''));
end $$;

commit;
