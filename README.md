# زنقة (Zanqa)

Social study timer: friends join a private room by code and compete on how much each one studies.
React + TypeScript + Vite on the front, Supabase (email accounts, Postgres + RLS, Realtime) on the back.

> **Status:** live. See `PROJECT_STATUS.md`.

## 1. What you need
- Node.js 20.19+ (https://nodejs.org) and a free Supabase account (https://supabase.com).

## 2. Create the backend (about 5 minutes)
1. Supabase Dashboard → **New project**. Wait until it is ready.
2. **Accounts:** follow `AUTH_SETUP.md` (email confirmation, redirect URL, custom SMTP). Anonymous sign-ins are no longer used.
3. Enable **Integrations -> Cron**, then in the **SQL Editor** run every file in `supabase/migrations/` in number order
   (0004 and 0005 cancel each other, so both can be skipped on a new project).
4. **Project Settings → API**: copy the **Project URL** and the **anon public** key.
   Never use the `service_role` key in this project.

## 3. Run it
```bash
cp .env.example .env      # then edit .env and paste the two values from step 2.4
npm install
npm run dev               # open the printed http://localhost:5173
```
Other commands: `npm run build` (typecheck + production build), `npm test` (unit tests).
Database tests (on an empty scratch Postgres only): `supabase/tests/run.sh <connection string>`.

## 4. Try it with a friend
1. Two browsers, two accounts. A creates a room and copies the link.
2. B opens the link and signs up or logs in.
3. A starts the room; each person starts and stops their own timer.

## 5. Deploy (optional)
The live site is on **Vercel**, which builds and publishes every push to `main`.
Set the two `VITE_` variables in the Vercel project settings.

## Admin dashboard
Run `0008_admin.sql`, then add your account's id to `public.admins`. The page is at `#/admin`.

## How it works (short)
- **Identity:** Supabase Auth accounts (email + password, with a confirmation email). The display name is a profile field.
  Setup steps (email confirmation, redirect URL, custom SMTP) are in `AUTH_SETUP.md`.
- **Security:** clients cannot write tables at all. Every change goes through `SECURITY DEFINER` functions that use
  `auth.uid()` (never a client-sent id) and validate state. Only members can read a room's data.
- **Timer:** each stretch is a row with `started_at`/`ended_at`; totals are computed in SQL. A running stretch stops
  at 3 hours, and the room owner can reset everyone's time at any moment.
- **Clean-up (every 5 minutes):** messages older than 12 hours go; a room idle for 7 days is deleted.
- **Realtime:** the app subscribes to row changes and re-fetches `get_room_state`; it also polls every 10 s and on
  reconnect, so a missed event self-heals.

## Known limitations
No study history yet; no in-app account deletion; the wordmark SVG uses live Arabic text
(see `brand/brand-guidelines.md`).
