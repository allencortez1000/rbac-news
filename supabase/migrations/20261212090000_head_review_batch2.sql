-- The RBAC head's review of 12 December 2026, second batch. Run once in the Supabase SQL editor
-- (or with `supabase db push`) before the site's code that uses these columns goes live. Each
-- statement only adds a column, so running it again changes nothing.

-- R5: the order she sets for "5 things today": 1 first. Stories she picked without a place come
-- after the placed ones, newest first.
alter table public.articles add column if not exists top5_rank smallint check (top5_rank between 1 and 99);
comment on column public.articles.top5_rank is 'Place in "5 things today" (1 first), set in the admin; empty for a story not placed.';

-- R7: the seasonal greeting video, played in the home page's Live slot while nothing is live. An
-- upload (/uploads/<name>.mp4) or a Facebook or YouTube video's address; shown only while switched on.
alter table public.live_settings add column if not exists seasonal_video_url text;
alter table public.live_settings add column if not exists seasonal_video_title text;
alter table public.live_settings add column if not exists seasonal_video_on boolean not null default false;
comment on column public.live_settings.seasonal_video_url is 'The seasonal greeting video: an upload (/uploads/…) or a Facebook or YouTube address. Never turns on a LIVE badge.';
comment on column public.live_settings.seasonal_video_on is 'Shown in the home page''s Live slot while true and nothing is live.';

-- Team note: a role on each admin account, so roles can be added later without a migration. Every
-- account is an admin for now (one shared account, as decided with the head).
alter table public.admin_users add column if not exists role text not null default 'admin';
comment on column public.admin_users.role is 'Not used yet: every account can do everything. Kept so roles can come later without a migration.';
