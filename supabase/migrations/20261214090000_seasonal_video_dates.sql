-- The seasonal video's dates (14 December 2026): the home page shows it from its start until its
-- end, in its banner while nothing is live and in the Live slot while RBAC is live. Run once in the
-- Supabase SQL editor before the site's code that uses these columns goes live. Each statement
-- only adds a column or a comment, so running it again changes nothing.
alter table public.live_settings add column if not exists seasonal_video_starts_at timestamptz;
alter table public.live_settings add column if not exists seasonal_video_ends_at timestamptz;
comment on column public.live_settings.seasonal_video_starts_at is 'When the home page starts showing the seasonal video; empty: as soon as it is switched on.';
comment on column public.live_settings.seasonal_video_ends_at is 'When the home page stops showing the seasonal video; empty: until it is switched off or removed.';
comment on column public.live_settings.seasonal_video_on is 'Shown on the home page while true and within its dates: in the banner while nothing is live, in the Live slot while RBAC is live.';
