-- The RBAC head's review of 12 December 2026, R4: scheduled stories. Run once in the Supabase SQL
-- editor before the site's code that uses these columns goes live. Running it again changes nothing.

-- A story set to go out by itself at its date and time (published_at) waits hidden as "scheduled",
-- then goes out (published, no schedule). An hourly filler stays out ("skipped") when another story
-- went out in the hour before its time (src/lib/admin/scheduled.ts).
alter table public.articles add column if not exists schedule text check (schedule in ('scheduled', 'skipped'));
alter table public.articles add column if not exists filler boolean not null default false;
comment on column public.articles.schedule is 'scheduled: hidden until published_at, then put out by the site; skipped: an hourly filler that stayed out. Empty otherwise.';
comment on column public.articles.filler is 'An hourly filler: a scheduled story that stays out when another story went out in the hour before its time.';
create index if not exists articles_scheduled_idx on public.articles (published_at) where schedule = 'scheduled';

-- Supabase's cron: every minute, while a scheduled story's time has come, it asks the site to put it
-- out (src/app/api/scheduled/route.ts, which then refreshes the site's pages); the rest of the time it
-- sends nothing. The address is the site's own: after the move to the real domain (R3), run this
-- cron.schedule again with the new address (the same job name replaces the job).
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;
-- pg_net's functions live in its own schema, net, wherever the extension itself is kept.
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'rbac-news-scheduled-stories',
  '* * * * *',
  $job$
  select net.http_post(url := 'https://rbac-news.netlify.app/api/scheduled', timeout_milliseconds := 30000)
  where exists (select 1 from public.articles where schedule = 'scheduled' and not published and published_at <= now())
  $job$
);

-- The cron notes every run (cron.job_run_details) and never clears the notes: keep a week of them.
-- Every day at 19:17 UTC, 3:17 AM in Manila.
select cron.schedule(
  'rbac-news-cron-history',
  '17 19 * * *',
  $job$ delete from cron.job_run_details where end_time < now() - interval '7 days' $job$
);
