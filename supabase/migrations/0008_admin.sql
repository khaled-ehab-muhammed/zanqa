-- Zanqa: admin dashboard. Every admin_* function checks the caller on the server. Safe to run more than once.
begin;

create table if not exists public.admins (user_id uuid primary key references auth.users (id) on delete cascade);
create table if not exists public.banned_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  banned_at timestamptz not null default now()
);
alter table public.admins enable row level security;
alter table public.banned_users enable row level security;
revoke all on public.admins, public.banned_users from anon, authenticated;

create or replace function public.is_admin () returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create or replace function public.assert_admin () returns void
language plpgsql stable security definer set search_path = public
as $$ begin if not public.is_admin() then raise exception 'NOT_ADMIN'; end if; end $$;

-- a banned person cannot write anything, even with a sign-in that has not expired yet
create or replace function public.block_banned () returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if exists (select 1 from public.banned_users where user_id = auth.uid()) then raise exception 'BANNED'; end if;
  return new;
end $$;
drop trigger if exists block_banned on public.rooms;
create trigger block_banned before insert on public.rooms for each row execute function public.block_banned();
drop trigger if exists block_banned on public.room_members;
create trigger block_banned before insert on public.room_members for each row execute function public.block_banned();
drop trigger if exists block_banned on public.study_sessions;
create trigger block_banned before insert on public.study_sessions for each row execute function public.block_banned();
drop trigger if exists block_banned on public.room_messages;
create trigger block_banned before insert on public.room_messages for each row execute function public.block_banned();

-- take someone out of a room; if they owned it, it goes to whoever studied the most
create or replace function public.remove_from_room (p_room uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare v_room public.rooms; v_next uuid;
begin
  select * into v_room from public.rooms where id = p_room for update;
  if not found then return; end if;
  update public.study_sessions set ended_at = now() where room_id = p_room and user_id = p_user and ended_at is null;
  delete from public.room_members where room_id = p_room and user_id = p_user;
  if v_room.founder_id = p_user then
    select m.user_id into v_next
      from public.room_members m
      left join public.study_sessions s on s.room_id = m.room_id and s.user_id = m.user_id
     where m.room_id = p_room
     group by m.user_id, m.joined_at
     order by coalesce(sum(extract(epoch from coalesce(s.ended_at, now()) - s.started_at)), 0) desc,
              m.joined_at, m.user_id
     limit 1;
    if v_next is null then delete from public.rooms where id = p_room;
    else update public.rooms set founder_id = v_next where id = p_room;
    end if;
  end if;
end $$;

create or replace function public.remove_from_all_rooms (p_user uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare v_id uuid;
begin
  for v_id in
    select room_id from public.room_members where user_id = p_user
    union select id from public.rooms where founder_id = p_user
  loop perform public.remove_from_room(v_id, p_user); end loop;
end $$;

create or replace function public.admin_stats () returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  perform public.assert_admin();
  return jsonb_build_object(
    'db_bytes', pg_database_size(current_database()),
    'users', (select count(*) from auth.users),
    'active_30d', (select count(*) from auth.users where last_sign_in_at > now() - interval '30 days'),
    'banned', (select count(*) from public.banned_users),
    'rooms', (select count(*) from public.rooms),
    'messages', (select count(*) from public.room_messages),
    'studying', (select count(*) from public.study_sessions where ended_at is null));
end $$;

create or replace function public.admin_users () returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  perform public.assert_admin();
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select u.id, u.email, p.display_name as name, u.created_at, u.last_sign_in_at,
             u.email_confirmed_at is not null as confirmed,
             exists (select 1 from public.banned_users b where b.user_id = u.id) as banned,
             exists (select 1 from public.admins a where a.user_id = u.id) as admin,
             (select count(*) from public.room_members m where m.user_id = u.id) as rooms,
             (select coalesce(floor(sum(extract(epoch from coalesce(s.ended_at, now()) - s.started_at))), 0)
                from public.study_sessions s where s.user_id = u.id) as seconds
        from auth.users u left join public.profiles p on p.id = u.id
       order by u.created_at desc limit 500) x
  ), '[]'::jsonb);
end $$;

create or replace function public.admin_rooms () returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  perform public.assert_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'code', r.code, 'name', r.name, 'status', r.status, 'last_activity_at', r.last_activity_at,
      'messages', (select count(*) from public.room_messages g where g.room_id = r.id),
      'members', coalesce((
        select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', p.display_name,
                 'founder', m.user_id = r.founder_id) order by m.joined_at)
          from public.room_members m join public.profiles p on p.id = m.user_id where m.room_id = r.id
      ), '[]'::jsonb)) order by r.last_activity_at desc)
    from public.rooms r
  ), '[]'::jsonb);
end $$;

create or replace function public.admin_messages (p_code text) returns jsonb
language plpgsql security definer set search_path = public
as $$
begin
  perform public.assert_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'name', p.display_name, 'body', m.body,
             'created_at', m.created_at) order by m.created_at desc)
      from public.room_messages m
      join public.rooms r on r.id = m.room_id
      join public.profiles p on p.id = m.user_id
     where r.code = p_code
  ), '[]'::jsonb);
end $$;

create or replace function public.admin_set_ban (p_user uuid, p_ban boolean) returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform public.assert_admin();
  if exists (select 1 from public.admins where user_id = p_user) then raise exception 'CANNOT_TOUCH_ADMIN'; end if;
  if p_ban then
    insert into public.banned_users (user_id) values (p_user) on conflict do nothing;
    update auth.users set banned_until = now() + interval '100 years' where id = p_user;
    delete from auth.sessions where user_id = p_user;
    perform public.remove_from_all_rooms(p_user);
  else
    delete from public.banned_users where user_id = p_user;
    update auth.users set banned_until = null where id = p_user;
  end if;
end $$;

create or replace function public.admin_delete_user (p_user uuid) returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform public.assert_admin();
  if exists (select 1 from public.admins where user_id = p_user) then raise exception 'CANNOT_TOUCH_ADMIN'; end if;
  perform public.remove_from_all_rooms(p_user);
  delete from auth.users where id = p_user;
end $$;

create or replace function public.admin_kick (p_code text, p_user uuid) returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform public.assert_admin();
  perform public.remove_from_room((select id from public.rooms where code = p_code), p_user);
end $$;

create or replace function public.admin_delete_room (p_code text) returns void
language plpgsql security definer set search_path = public
as $$ begin perform public.assert_admin(); delete from public.rooms where code = p_code; end $$;

create or replace function public.admin_delete_message (p_id uuid) returns void
language plpgsql security definer set search_path = public
as $$ begin perform public.assert_admin(); delete from public.room_messages where id = p_id; end $$;

revoke execute on function
  public.is_admin(), public.assert_admin(), public.block_banned(), public.remove_from_room(uuid, uuid),
  public.remove_from_all_rooms(uuid), public.admin_stats(), public.admin_users(), public.admin_rooms(),
  public.admin_messages(text), public.admin_set_ban(uuid, boolean), public.admin_delete_user(uuid),
  public.admin_kick(text, uuid), public.admin_delete_room(text), public.admin_delete_message(uuid)
from public, anon, authenticated;
grant execute on function
  public.is_admin(), public.admin_stats(), public.admin_users(), public.admin_rooms(),
  public.admin_messages(text), public.admin_set_ban(uuid, boolean), public.admin_delete_user(uuid),
  public.admin_kick(text, uuid), public.admin_delete_room(text), public.admin_delete_message(uuid)
to authenticated;

commit;
