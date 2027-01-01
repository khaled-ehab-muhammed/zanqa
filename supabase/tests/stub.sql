-- just enough of Supabase to run the migrations on a plain local Postgres
create role anon; create role authenticated;
create schema auth; create schema extensions; create schema cron;
create table auth.users (id uuid primary key, email text, created_at timestamptz default now(), last_sign_in_at timestamptz, email_confirmed_at timestamptz default now(), banned_until timestamptz);
create table auth.sessions (id serial, user_id uuid references auth.users on delete cascade);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
create function cron.schedule(text,text,text) returns int language sql as 'select 1';
create publication supabase_realtime;
grant usage on schema public, auth to anon, authenticated;
