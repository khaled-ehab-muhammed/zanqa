# Project status

## Live
Accounts, rooms, timers, ranking, chat, "زنقات" list, invite links, 3-hour cap, automatic clean-up, owner reset, admin dashboard (`#/admin`), limits on rooms and wrong codes. Hosted on Vercel.

## Next
Rounds with a winner and study history; account deletion, privacy page, report/block, SMTP; PWA; TWA for Google Play.

## Checks
`npm test`, `npm run build`, and `supabase/tests/run.sh` (database rules).

## سجل المذاكرة ومهامي

- `supabase/migrations/0011_study_log.sql`: يتشغّل قبل رفع الموقع.
- `#/log`: شارت الأسبوع وكالندر الشهر (المربع كامل عند 12 ساعة).
- مهامي في اللوبي، ومربوطة بأيام الكالندر مع ملاحظة لكل يوم.
