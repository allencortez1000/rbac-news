-- RBAC News: the site's content and what the newsroom saves in the admin (/admin).
--
-- Only the site's server reads and writes these tables, with the project's secret key
-- (SUPABASE_SECRET_KEY, see .env.example). Row level security is on with no policies, and the
-- public roles (anon, authenticated) have no rights on them, so the publishable key reads nothing.
-- scripts/supabase-import.mjs fills them with the site's built-in content.

-- ── people and topics ───────────────────────────────────────────────────────

create table public.authors (
  slug text primary key,
  name text not null,
  role text not null default '',
  initials text not null default '',
  avatar jsonb,
  bio text not null default '',
  socials jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
comment on table public.authors is 'Reporters and the newsroom. A story names its author by slug.';
comment on column public.authors.avatar is 'A picture { url, alt }, or null: the initials are shown.';
comment on column public.authors.socials is 'Links: [{ platform, url }].';

create table public.tags (
  slug text primary key,
  name text not null
);
comment on table public.tags is 'Topics (/topic/<slug>). A story lists its tags by slug.';

-- ── stories ─────────────────────────────────────────────────────────────────

create table public.articles (
  id text primary key,
  section text not null check (section in ('news', 'entertainment', 'sports')),
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  kicker text not null default '',
  dek text not null default '',
  hero_image jsonb not null,
  author_slug text not null references public.authors (slug) on update cascade,
  tags text[] not null default '{}',
  published_at timestamptz not null,
  updated_at timestamptz,
  date_only boolean not null default false,
  type text not null default 'standard' check (type in ('standard', 'liveblog')),
  breaking boolean not null default false,
  top5 boolean not null default false,
  featured boolean not null default false,
  documentary boolean not null default false,
  source_url text,
  video_seconds integer,
  body jsonb not null default '[]'::jsonb,
  live_updates jsonb,
  published boolean not null default true,
  origin text not null default 'admin' check (origin in ('built-in', 'admin')),
  saved_at timestamptz,
  saved_by text,
  created_at timestamptz not null default now(),
  unique (section, slug)
);
create index articles_published_at_idx on public.articles (published_at desc);
create index articles_author_slug_idx on public.articles (author_slug);
comment on table public.articles is 'Stories: the official site''s, which came with the site (origin built-in), and those written in the admin.';
comment on column public.articles.id is 'article-… for a story that came with the site, admin-… for one written in the admin.';
comment on column public.articles.hero_image is 'The picture { url, alt, caption, credit, crop, width, height }. An upload is /uploads/<name>, a file in the bucket "uploads".';
comment on column public.articles.tags is 'Tag slugs (public.tags).';
comment on column public.articles.updated_at is 'Shown as "Updated" on the story: set when it is corrected well after it was published. The last save is saved_at.';
comment on column public.articles.date_only is 'The time of day is not known: the site shows the date alone.';
comment on column public.articles.body is 'The text as Portable Text: paragraphs (block), videoBlock, imageBlock, pullquote, embedBlock, gallery.';
comment on column public.articles.live_updates is 'A live blog''s updates: [{ _key, time, title, body, pinned }].';
comment on column public.articles.published is 'False: kept in the admin, off the site.';
comment on column public.articles.origin is 'built-in: came with the site. admin: written in the admin.';
comment on column public.articles.saved_at is 'When it was last saved in the admin, and by whom (saved_by, an admin username). Null: never changed there.';

-- ── radio ───────────────────────────────────────────────────────────────────

create table public.programs (
  id text primary key,
  slug text not null unique,
  title text not null,
  host_slug text references public.authors (slug) on update cascade on delete set null,
  host_name text,
  cover_art jsonb not null,
  description text not null default '',
  schedule jsonb not null default '[]'::jsonb,
  stream_url text not null default '',
  position integer not null default 0
);
create index programs_host_slug_idx on public.programs (host_slug);
comment on table public.programs is 'The radio programmes (/shows), in the order of position.';
comment on column public.programs.host_slug is 'The host''s author profile, if they have one; otherwise host_name is shown.';
comment on column public.programs.schedule is 'When it is on air, Manila time: [{ day: mon … sun, start: "HH:MM", end: "HH:MM" }].';

create table public.episodes (
  program_id text not null references public.programs (id) on update cascade on delete cascade,
  key text not null,
  title text not null,
  date date not null,
  video_id text,
  audio_url text,
  duration integer,
  description text,
  position integer not null default 0,
  primary key (program_id, key)
);
comment on table public.episodes is 'A programme''s past episodes, shown newest first (by date, then position).';
comment on column public.episodes.video_id is 'The episode on YouTube: the video''s 11-character id.';
comment on column public.episodes.duration is 'Seconds.';

-- ── live ────────────────────────────────────────────────────────────────────

create table public.live_settings (
  id smallint primary key default 1 check (id = 1),
  youtube_channel_url text not null default '',
  youtube_channel_id text not null default '',
  title text not null default 'RBAC News Live',
  next_program_slug text,
  last_stream_url text,
  facebook_url text,
  facebook_title text,
  youtube_url text,
  youtube_title text,
  updated_at timestamptz,
  updated_by text
);
comment on table public.live_settings is 'One row: the live stream. The admin''s Live page sets the Facebook and YouTube addresses.';
comment on column public.live_settings.youtube_channel_id is 'The RBAC News YouTube channel: the site finds a public live on it by itself.';
comment on column public.live_settings.facebook_url is 'A Facebook live set in the admin (…/videos/…). Facebook comes first.';
comment on column public.live_settings.youtube_url is 'A YouTube live set in the admin (https://www.youtube.com/watch?v=…): the site is live with it until it is ended.';

-- ── site ────────────────────────────────────────────────────────────────────

create table public.site_settings (
  id smallint primary key default 1 check (id = 1),
  site_name text not null,
  legal_name text not null,
  founding_date text not null,
  tagline text not null default '',
  promise text not null default '',
  description text not null default '',
  meta_description text not null default '',
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  contact_line text not null default '',
  socials jsonb not null default '[]'::jsonb,
  packages jsonb not null default '[]'::jsonb,
  audience_stats jsonb not null default '[]'::jsonb,
  about jsonb not null,
  services jsonb not null,
  newsletter jsonb not null,
  ticker jsonb,
  updated_at timestamptz not null default now()
);
comment on table public.site_settings is 'One row: the company''s details and words on the site (contact, socials, rate card, About, the home ticker).';

-- ── advertisers ─────────────────────────────────────────────────────────────

create table public.ad_videos (
  id text primary key,
  advertiser text not null,
  title text not null,
  description text,
  video text not null,
  poster text,
  published boolean not null default true,
  position integer not null default 0,
  saved_at timestamptz not null default now(),
  saved_by text not null
);
create index ad_videos_position_idx on public.ad_videos (position);
comment on table public.ad_videos is 'Advertisers'' videos on the Advertise page, in the order of position (smallest first).';
comment on column public.ad_videos.video is 'The video: /uploads/<name>.mp4 or .webm, a file in the bucket "uploads".';
comment on column public.ad_videos.poster is 'The picture shown before it plays (/uploads/<name>), or null: its first frame.';
comment on column public.ad_videos.published is 'False: kept in the admin, off the Advertise page.';

-- ── admin accounts ──────────────────────────────────────────────────────────

create table public.admin_users (
  username text primary key check (username <> '' and username = lower(username)),
  name text not null,
  password_hash text not null check (password_hash like 'scrypt:%'),
  created_at timestamptz not null default now()
);
comment on table public.admin_users is 'Who can sign in to the admin. The password is kept as a hash, never as text: npm run admin:user sets one.';

-- ── forms ───────────────────────────────────────────────────────────────────

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('advertise', 'contact')),
  name text not null,
  company text not null default '',
  email text not null,
  phone text not null default '',
  budget text not null default '',
  message text not null,
  status text not null default 'new' check (status in ('new', 'in-progress', 'closed')),
  created_at timestamptz not null default now()
);
create index inquiries_created_at_idx on public.inquiries (created_at desc);
comment on table public.inquiries is 'The Contact and Advertise forms (/api/inquiry). status: new, in-progress or closed.';

create table public.subscribers (
  email text primary key check (email = lower(email)),
  source text not null default 'site',
  created_at timestamptz not null default now()
);
comment on table public.subscribers is 'Newsletter sign-ups (/api/subscribe).';

-- ── access: the site's server only ──────────────────────────────────────────

do $$
declare
  t text;
begin
  foreach t in array array['authors', 'tags', 'articles', 'programs', 'episodes', 'live_settings', 'site_settings', 'ad_videos', 'admin_users', 'inquiries', 'subscribers'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
  end loop;
end $$;

-- ── uploads: pictures and advertisers' videos from the admin ────────────────
-- Public: anyone can open a file by its address, as the site shows them. Without policies on
-- storage.objects, nobody can list, add, change or delete files but the site's server (which
-- also hands the admin's browser a one-time address to upload a video to).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('uploads', 'uploads', true, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']);
