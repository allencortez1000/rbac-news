/**
 * The rows of the Supabase tables (supabase/migrations) and the site's own shapes
 * (src/lib/content/types.ts), one into the other. Used by the site, the admin, the import
 * script (scripts/supabase-import.mjs) and, for the seasonal video's dates, the browser
 * (seasonalClock.ts).
 *
 * Type imports only, so the tests and the import script can load this file as it is
 * (tests/supabase.test.mjs).
 */
import type { Schedule } from '../admin/scheduled'
import type { StoredAdVideo } from '../admin/store'
import type { AdVideo, Article, Author, AuthorSummary, BodyBlock, Episode, LiveStatus, LiveUpdate, Program, ProgramSummary, SeasonalVideo, Section, SiteSettings, Tag } from '../content/types'

/** Postgres answers "2026-12-05 05:47:00+00"; the site compares times as "2026-12-05T05:47:00.000Z". */
export function iso(value: string): string
export function iso(value: string | null): string | null
export function iso(value: string | null): string | null {
  if (!value) return null
  const time = new Date(value)
  return Number.isNaN(time.getTime()) ? value : time.toISOString()
}

// ── people and topics ──────────────────────────────────────────────────────

export interface AuthorRow {
  slug: string
  name: string
  role: string
  initials: string
  avatar: Author['avatar']
  bio: string
  socials: Author['socials']
}

export const authorToRow = (a: Author): AuthorRow => ({
  slug: a.slug,
  name: a.name,
  role: a.role,
  initials: a.initials,
  avatar: a.avatar ?? null,
  bio: a.bio,
  socials: a.socials ?? [],
})

export const rowToAuthor = (r: AuthorRow): Author => ({
  name: r.name,
  slug: r.slug,
  role: r.role,
  initials: r.initials,
  avatar: r.avatar ?? null,
  bio: r.bio,
  socials: r.socials ?? [],
})

export const authorSummary = (a: Author | AuthorRow): AuthorSummary => ({ name: a.name, slug: a.slug, role: a.role, initials: a.initials, avatar: a.avatar ?? null })

export interface TagRow {
  slug: string
  name: string
}

// ── stories ────────────────────────────────────────────────────────────────

export type ArticleOrigin = 'built-in' | 'admin'

export interface ArticleRow {
  id: string
  section: string
  slug: string
  title: string
  kicker: string
  dek: string
  hero_image: Article['heroImage']
  author_slug: string
  tags: string[]
  published_at: string
  updated_at: string | null
  date_only: boolean
  type: string
  breaking: boolean
  top5: boolean
  /** Added by the second migration (20261212090000): absent before it runs. */
  top5_rank?: number | null
  featured: boolean
  documentary: boolean
  source_url: string | null
  video_seconds: number | null
  body: BodyBlock[]
  live_updates: LiveUpdate[] | null
  published: boolean
  origin: ArticleOrigin
  saved_at: string | null
  saved_by: string | null
  /** Added by the R4 migration (20261212160000): absent before it runs. See StoredArticle (src/lib/admin/store.ts). */
  schedule?: string | null
  filler?: boolean
}

/** What the admin keeps beside a story. */
export interface StoryMeta {
  published: boolean
  origin: ArticleOrigin
  savedAt: string | null
  savedBy: string | null
  /** Where it stands in the schedule (the head's review, R4); none when left out. */
  schedule?: Schedule | null
  /** An hourly filler; not one when left out. */
  filler?: boolean
}

export function articleToRow(article: Article, meta: StoryMeta): ArticleRow {
  return {
    id: article._id,
    section: article.section,
    slug: article.slug,
    title: article.title,
    kicker: article.kicker,
    dek: article.dek,
    hero_image: article.heroImage,
    author_slug: article.author.slug,
    tags: article.tags.map((t) => t.slug),
    published_at: article.publishedAt,
    updated_at: article.updatedAt ?? null,
    date_only: Boolean(article.dateOnly),
    type: article.type,
    breaking: article.breaking,
    top5: article.top5,
    top5_rank: article.top5Rank ?? null,
    featured: article.featured,
    documentary: article.documentary,
    source_url: article.sourceUrl || null,
    video_seconds: article.videoSeconds || null,
    body: article.body,
    live_updates: article.liveUpdates?.length ? article.liveUpdates : null,
    published: meta.published,
    origin: meta.origin,
    saved_at: meta.savedAt,
    saved_by: meta.savedBy,
    schedule: meta.published ? null : (meta.schedule ?? null),
    filler: Boolean(meta.filler),
  }
}

export interface ArticleLookups {
  authors: Map<string, AuthorSummary>
  tags: Map<string, Tag>
  /** Minutes to read the text (src/lib/content/text.ts). */
  readingMinutes: (body: BodyBlock[]) => number
}

/** A story as the site has it. Optional fields are set only when they have a value, as in the built-in content. */
export function rowToArticle(row: ArticleRow, { authors, tags, readingMinutes }: ArticleLookups): Article {
  const article: Article = {
    _id: row.id,
    title: row.title,
    slug: row.slug,
    section: row.section as Section,
    kicker: row.kicker,
    dek: row.dek,
    heroImage: row.hero_image,
    author: authors.get(row.author_slug) ?? { name: 'RBAC News', slug: row.author_slug, role: '', initials: 'RN', avatar: null },
    tags: row.tags.map((slug) => tags.get(slug)).filter((tag): tag is Tag => Boolean(tag)),
    publishedAt: iso(row.published_at),
    readTime: readingMinutes(row.body),
    breaking: row.breaking,
    top5: row.top5,
    featured: row.featured,
    documentary: row.documentary,
    type: row.type === 'liveblog' ? 'liveblog' : 'standard',
    body: row.body,
  }
  if (row.top5_rank) article.top5Rank = row.top5_rank
  if (row.updated_at) article.updatedAt = iso(row.updated_at)
  if (row.date_only) article.dateOnly = true
  if (row.source_url) article.sourceUrl = row.source_url
  if (row.video_seconds) article.videoSeconds = row.video_seconds
  if (row.live_updates?.length) article.liveUpdates = row.live_updates
  return article
}

/** Where a story in the admin's list comes from: as the admin's list shows it. */
export function storyOrigin(row: Pick<ArticleRow, 'origin' | 'saved_at'>): 'built-in' | 'changed' | 'new' {
  if (row.origin === 'admin') return 'new'
  return row.saved_at ? 'changed' : 'built-in'
}

// ── radio ──────────────────────────────────────────────────────────────────

export interface EpisodeRow {
  program_id: string
  key: string
  title: string
  date: string
  video_id: string | null
  audio_url: string | null
  duration: number | null
  description: string | null
  position: number
}

export interface ProgramRow {
  id: string
  slug: string
  title: string
  host_slug: string | null
  host_name: string | null
  cover_art: Program['coverArt']
  description: string
  schedule: Program['schedule']
  stream_url: string
  position: number
}

/** A host who has no author profile, shown by name: "Junard Acapulco & Sir Manny" → "JA". */
export function namedHost(name: string): AuthorSummary {
  const initials = name
    .split(/\s+/)
    .filter((w) => /^[A-Z]/.test(w))
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
  return { name, slug: '', role: 'Host', avatar: null, initials }
}

/** Newest first; on the same day, in the order they were listed. */
const byNewest = (a: EpisodeRow, b: EpisodeRow) => b.date.localeCompare(a.date) || a.position - b.position

export function rowToProgram(row: ProgramRow, episodes: EpisodeRow[], authors: Map<string, AuthorSummary>): Program {
  const host = row.host_slug ? authors.get(row.host_slug) : undefined
  return {
    _id: row.id,
    title: row.title,
    slug: row.slug,
    host: host ?? (row.host_name?.trim() ? namedHost(row.host_name.trim()) : null),
    coverArt: row.cover_art,
    description: row.description,
    schedule: row.schedule,
    streamUrl: row.stream_url,
    episodes: [...episodes].sort(byNewest).map(
      (e): Episode => ({
        _key: e.key,
        title: e.title,
        date: e.date,
        audioUrl: e.audio_url ?? null,
        duration: e.duration ?? null,
        ...(e.description ? { description: e.description } : {}),
        ...(e.video_id ? { videoId: e.video_id } : {}),
      }),
    ),
  }
}

/**
 * A show's row, as the admin saves it: its host is an author's profile (host_slug) or a name
 * (host_name). Its past episodes are rows of their own, which saving a show leaves as they are.
 */
export function programToRow(program: Omit<Program, 'episodes'>, position: number): ProgramRow {
  const host = program.host
  return {
    id: program._id,
    slug: program.slug,
    title: program.title,
    host_slug: host?.slug || null,
    host_name: host && !host.slug ? host.name : null,
    cover_art: program.coverArt,
    description: program.description,
    schedule: program.schedule,
    stream_url: program.streamUrl,
    position,
  }
}

// ── live ───────────────────────────────────────────────────────────────────

export interface LiveRow {
  youtube_channel_url: string
  youtube_channel_id: string
  title: string
  next_program_slug: string | null
  last_stream_url: string | null
  facebook_url: string | null
  facebook_title: string | null
  youtube_url: string | null
  youtube_title: string | null
  /** Added by the second migration (20261212090000): absent before it runs. */
  seasonal_video_url?: string | null
  seasonal_video_title?: string | null
  seasonal_video_on?: boolean
  /** Added by the seasonal video's dates (20261214090000): absent before it runs. */
  seasonal_video_starts_at?: string | null
  seasonal_video_ends_at?: string | null
  updated_at: string | null
  updated_by: string | null
}

/** What a seasonal video's address is: an upload (/uploads/…), a YouTube video or a Facebook one. */
export function seasonalKind(url: string): SeasonalVideo['kind'] {
  if (url.startsWith('/uploads/') || /\.(mp4|webm)(\?|$)/i.test(url)) return 'file'
  return /(^|\.|\/\/)(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(url) ? 'youtube' : 'facebook'
}

/** The seasonal video the admin set, as saved there (on or off). */
export interface AdminSeasonal {
  url: string
  title: string
  on: boolean
  /** When the home page starts showing it (an ISO instant); null: as soon as it is switched on. */
  startsAt: string | null
  /** When it stops; null: not until it is switched off or removed. */
  endsAt: string | null
}

export function rowToAdminSeasonal(row: LiveRow | null): AdminSeasonal | null {
  if (!row?.seasonal_video_url) return null
  return {
    url: row.seasonal_video_url,
    title: row.seasonal_video_title ?? '',
    on: Boolean(row.seasonal_video_on),
    startsAt: row.seasonal_video_starts_at ?? null,
    endsAt: row.seasonal_video_ends_at ?? null,
  }
}

/**
 * Whether `now` is within the seasonal video's dates: from its start, if it has one, until its end,
 * if it has one. The browser goes by the same rule, by the visitor's clock (seasonalClock.ts).
 */
export function seasonalWithin(dates: Pick<AdminSeasonal, 'startsAt' | 'endsAt'>, now: Date): boolean {
  const time = now.getTime()
  return !(dates.startsAt && Date.parse(dates.startsAt) > time) && !(dates.endsAt && Date.parse(dates.endsAt) <= time)
}

/**
 * The seasonal video the site is given: while it is switched on and not over, playing now or
 * waiting for its start, with its dates, so that the pages start and stop it on time themselves.
 */
export function seasonalVideo(saved: AdminSeasonal | null, now: Date = new Date()): SeasonalVideo | null {
  if (!saved?.on || !saved.url || (saved.endsAt && Date.parse(saved.endsAt) <= now.getTime())) return null
  return { kind: seasonalKind(saved.url), url: saved.url, title: saved.title, startsAt: saved.startsAt, endsAt: saved.endsAt, showing: seasonalWithin(saved, now) }
}

/**
 * What the home banner and the Live page show. A live set in the admin makes the site live: on
 * Facebook (which comes first, as on the site's players), or on YouTube with that video. `now`
 * decides whether the seasonal video is within its dates.
 */
export function rowToLiveStatus(row: LiveRow, nextProgram: ProgramSummary | null, now: Date = new Date()): LiveStatus {
  const status: LiveStatus = {
    isLive: false,
    platform: null,
    youtubeUrl: row.youtube_channel_url,
    youtubeChannelId: row.youtube_channel_id,
    title: row.title || 'RBAC News Live',
    nextProgram,
    lastStreamUrl: row.last_stream_url,
    seasonal: seasonalVideo(rowToAdminSeasonal(row), now),
  }
  if (row.facebook_url) return { ...status, isLive: true, platform: 'facebook', title: row.facebook_title || status.title }
  return row.youtube_url ? { ...status, isLive: true, platform: 'youtube', youtubeUrl: row.youtube_url, title: row.youtube_title || status.title } : status
}

/** The Facebook and YouTube lives and the seasonal video set in the admin, in the shape of the admin's store. */
export function rowToAdminLive(row: LiveRow | null): {
  live: { facebookUrl: string; facebookTitle: string } | null
  youtube: { url: string; title: string } | null
  seasonal: AdminSeasonal | null
} {
  return {
    live: row?.facebook_url ? { facebookUrl: row.facebook_url, facebookTitle: row.facebook_title ?? '' } : null,
    youtube: row?.youtube_url ? { url: row.youtube_url, title: row.youtube_title ?? '' } : null,
    seasonal: rowToAdminSeasonal(row),
  }
}

// ── site ───────────────────────────────────────────────────────────────────

export interface SiteRow {
  site_name: string
  legal_name: string
  founding_date: string
  tagline: string
  promise: string
  description: string
  meta_description: string
  email: string
  phone: string
  address: string
  contact_line: string
  socials: SiteSettings['socials']
  packages: SiteSettings['packages']
  audience_stats: SiteSettings['audienceStats']
  about: SiteSettings['about']
  services: SiteSettings['services']
  newsletter: SiteSettings['newsletter']
  ticker: SiteSettings['ticker'] | null
}

export const siteToRow = (s: SiteSettings): SiteRow => ({
  site_name: s.siteName,
  legal_name: s.legalName,
  founding_date: s.foundingDate,
  tagline: s.tagline,
  promise: s.promise,
  description: s.description,
  meta_description: s.metaDescription,
  email: s.email,
  phone: s.phone,
  address: s.address,
  contact_line: s.contactLine,
  socials: s.socials,
  packages: s.packages,
  audience_stats: s.audienceStats,
  about: s.about,
  services: s.services,
  newsletter: s.newsletter,
  ticker: s.ticker ?? null,
})

export function rowToSite(r: SiteRow): SiteSettings {
  const site: SiteSettings = {
    siteName: r.site_name,
    legalName: r.legal_name,
    foundingDate: r.founding_date,
    tagline: r.tagline,
    promise: r.promise,
    description: r.description,
    metaDescription: r.meta_description,
    about: r.about,
    services: r.services,
    newsletter: r.newsletter,
    contactLine: r.contact_line,
    email: r.email,
    phone: r.phone,
    address: r.address,
    socials: r.socials,
    packages: r.packages,
    audienceStats: r.audience_stats,
  }
  if (r.ticker) site.ticker = r.ticker
  return site
}

// ── advertisers ────────────────────────────────────────────────────────────

export interface AdRow {
  id: string
  advertiser: string
  title: string
  description: string | null
  video: string
  poster: string | null
  published: boolean
  position: number
  saved_at: string
  saved_by: string
}

export const adToRow = (ad: StoredAdVideo, position: number): AdRow => ({
  id: ad.id,
  advertiser: ad.advertiser,
  title: ad.title,
  description: ad.description,
  video: ad.video,
  poster: ad.poster,
  published: ad.published,
  position,
  saved_at: ad.savedAt,
  saved_by: ad.savedBy,
})

export const rowToStoredAd = (r: AdRow): StoredAdVideo => ({
  id: r.id,
  advertiser: r.advertiser,
  title: r.title,
  description: r.description,
  video: r.video,
  poster: r.poster,
  published: r.published,
  savedAt: iso(r.saved_at),
  savedBy: r.saved_by,
})

/** What the Advertise page shows of a video: none of the admin's own fields. */
export const rowToAdVideo = (r: AdRow): AdVideo => ({ id: r.id, advertiser: r.advertiser, title: r.title, description: r.description, video: r.video, poster: r.poster })
