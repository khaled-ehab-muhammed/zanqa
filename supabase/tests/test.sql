\set ON_ERROR_STOP 1
set client_min_messages = notice;
create function public.fails(q text, code text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm like '%' || code || '%' then return; end if;
    raise exception 'expected % from %, got %', code, q, sqlerrm;
  end;
  raise exception 'expected % from %, but it succeeded', code, q;
end $$;
grant execute on function public.fails(text, text) to authenticated;
create function public.ok(b boolean, what text) returns void language plpgsql as $$
begin if b is not true then raise exception 'FAILED: %', what; end if; end $$;
grant execute on function public.ok(boolean, text) to authenticated;

insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a', 'admin@x'), ('00000000-0000-0000-0000-00000000000b', 'b@x'),
 ('00000000-0000-0000-0000-00000000000c', 'c@x');
insert into public.profiles (id, display_name) select id, split_part(email, '@', 1) || '_' from auth.users;
insert into public.admins values ('00000000-0000-0000-0000-00000000000a');

set role authenticated;
set app.uid = '00000000-0000-0000-0000-00000000000b';
select public.create_room('one') as code \gset
set app.uid = '00000000-0000-0000-0000-00000000000c';
select public.fails(format('select public.get_room_state(%L)', :'code'), 'ROOM_NOT_FOUND');
select public.fails(format('select public.send_message(%L, %L)', :'code', 'hi'), 'ROOM_NOT_FOUND');
select public.ok(public.join_room(:'code') = :'code', 'join');
select public.fails(format('select public.start_competition(%L)', :'code'), 'NOT_FOUNDER');
select public.fails(format('select public.reset_timers(%L)', :'code'), 'NOT_FOUNDER');
select public.fails(format('select public.start_timer(%L)', :'code'), 'NOT_STARTED');
select public.fails('select * from public.admins', 'permission denied');
select public.fails('select public.admin_users()', 'NOT_ADMIN');
select public.fails(format('select public.my_room(%L)', :'code'), 'permission denied');
select public.send_message(:'code', 'x') from generate_series(1, 5);
select public.fails(format('select public.send_message(%L, %L)', :'code', 'x'), 'RATE_LIMIT');

set app.uid = '00000000-0000-0000-0000-00000000000b';
select public.start_competition(:'code');
select public.start_timer(:'code');
select public.start_timer(:'code');
select public.pause_timer(:'code');
select public.reset_timers(:'code');
select public.create_room('n') from generate_series(1, 4);
select public.fails($$select public.create_room('sixth')$$, 'TOO_MANY_ROOMS');
select public.leave_room(:'code');

set app.uid = '00000000-0000-0000-0000-00000000000c';
select public.ok((public.get_room_state(:'code') -> 'room' ->> 'founder_id') = auth.uid()::text, 'owner handed over');
select public.ok(public.join_room('ZZZZZZ') is null, 'wrong code') from generate_series(1, 10);
select public.fails($$select public.join_room('ZZZZZZ')$$, 'TOO_MANY_ATTEMPTS');

set app.uid = '00000000-0000-0000-0000-00000000000a';
select public.admin_set_ban('00000000-0000-0000-0000-00000000000c', true);
set app.uid = '00000000-0000-0000-0000-00000000000c';
select public.fails($$select public.create_room('x')$$, 'BANNED');
set app.uid = '00000000-0000-0000-0000-00000000000a';
select public.admin_delete_user('00000000-0000-0000-0000-00000000000b');
select public.ok((public.admin_stats() ->> 'users')::int = 2, 'user deleted');

reset role;
insert into public.rooms (id, code, name, founder_id, last_activity_at)
values ('10000000-0000-0000-0000-000000000000', 'IDLE00', 'idle', '00000000-0000-0000-0000-00000000000a', now() - interval '8 days');
select public.cleanup_zanqa();
select public.ok(not exists (select 1 from public.rooms where code = 'IDLE00'), 'idle room removed');
-- study history, to-do list and notes
set role authenticated;
set app.uid = '00000000-0000-0000-0000-00000000000a';
select public.create_room('log') as logroom \gset
reset role;
insert into public.study_sessions (room_id, user_id, started_at, ended_at)
select id, founder_id, timestamp '2026-03-10 23:00' at time zone 'Africa/Cairo', timestamp '2026-03-11 01:00' at time zone 'Africa/Cairo' from public.rooms where code = :'logroom';
insert into public.study_sessions (room_id, user_id, started_at, ended_at)
select id, founder_id, timestamp '2026-03-10 23:30' at time zone 'Africa/Cairo', timestamp '2026-03-10 23:45' at time zone 'Africa/Cairo' from public.rooms where code = :'logroom';
delete from public.rooms where code = :'logroom';
set role authenticated;
select public.ok((public.get_study_log('2026-03-10', '2026-03-11') #>> '{days,0,seconds}')::int = 3600, 'history survives, overlap counted once');
select public.ok((public.get_study_log('2026-03-10', '2026-03-11') #>> '{days,1,seconds}')::int = 3600, 'split at midnight');
select public.ok(jsonb_array_length(public.get_day('2026-03-10') -> 'sessions') = 2, 'day sessions');
select public.add_todo('chapter 1');
select public.add_todo('chapter 2');
select public.set_day_note(current_date, 'done');
select public.ok(jsonb_array_length(public.get_todos()) = 2, 'todos added');
select (public.get_todos() #>> '{0,id}') as todo \gset
set app.uid = '00000000-0000-0000-0000-00000000000c';
select public.delete_todo(:'todo');
select public.ok(jsonb_array_length(public.get_todos()) = 0, 'todos are private');
set app.uid = '00000000-0000-0000-0000-00000000000a';
select public.set_todo(:'todo', true);
select (now() at time zone 'Africa/Cairo')::date as today \gset
select public.ok(public.get_day(:'today') #>> '{todos,0,body}' = 'chapter 1', 'done task recorded today');
select public.ok((public.get_study_log(:'today', :'today') #>> '{days,0,done}')::int = 1, 'counted in the calendar');
select public.clear_todos();
select public.ok(jsonb_array_length(public.get_todos()) = 0, 'list cleared');
select public.ok(jsonb_array_length(public.get_day(:'today') -> 'todos') = 1, 'history kept');
select public.fails($$select * from public.todos$$, 'permission denied');
reset role;
-- avatars
set role authenticated;
set app.uid = '00000000-0000-0000-0000-00000000000a';
select public.set_avatar(5);
select public.fails($$select public.set_avatar(99)$$, 'BAD_AVATAR');
select public.create_room('av') as avroom \gset
select public.ok((public.get_room_avatars(:'avroom') ->> auth.uid()::text)::int = 5, 'avatar shown in room');
set app.uid = '00000000-0000-0000-0000-00000000000c';
select public.fails(format('select public.get_room_avatars(%L)', :'avroom'), 'ROOM_NOT_FOUND');
reset role;
\echo ALL DATABASE TESTS PASSED
