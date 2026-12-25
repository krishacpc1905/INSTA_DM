-- Log retention.
--
-- The anti-spam window only needs the last 30 minutes of logs, so there is no
-- reason to keep a permanent per-user activity trail. This schedules a daily
-- purge of logs older than 7 days.
--
-- Prerequisite: enable the pg_cron extension once, in the Supabase dashboard
-- (Database -> Extensions -> pg_cron), or:
--   create extension if not exists pg_cron;
--
-- If you prefer not to use pg_cron, skip this file and run `npm run purge`
-- on a schedule instead (e.g. a daily Vercel Cron or GitHub Action).

select cron.schedule(
  'purge-old-logs',
  '0 3 * * *', -- daily at 03:00 UTC
  $$ delete from public.logs where timestamp < now() - interval '7 days' $$
);
