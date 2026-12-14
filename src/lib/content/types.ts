import type { DayKey, Section } from '../sections'

export type { DayKey, Section }

export interface ImageRef {
  url: string
  alt: string
  caption?: string | null
  credit?: string | null
  /** "16:9", "1:1", "3:2": the ratio the image was chosen for. */
  crop?: string | null
  /** Pixel size of the file, when known. A picture taller than it is wide is shown whole, not cropped. */
  width?: number | null
  height?: number | null
}

export interface AuthorSummary {
  name: string
  slug: string
  role: string
  initials: string
  avatar: ImageRef | null
}

export interface SocialLink {
  platform: string
  url: string
}

export interface Author extends AuthorSummary {
  bio: string
  socials: SocialLink[]
}

export interface Tag {
  name: string
  slug: string
}

/**
 * A Portable Text block or one of the body objects of the Sanity schema, with assets resolved:
 * imageBlock { url, alt, caption, credit, crop, hotspot? }, videoBlock { url, caption, captionsUrl },
 * audioBlock { title, url | fileUrl, duration }, embedBlock { url, caption }, pullquote { text,
 * attribution }, gallery { images: imageBlock[], caption }.
 */
export interface BodyBlock {
  _type: string
  _key: string
  [field: string]: unknown
}

export type ArticleType = 'standard' | 'liveblog'

/** The shape the API, the cards and the search index use. */
export interface ArticleSummary {
  _id: string
  title: string
  slug: string
  section: Section
  kicker: string
  dek: string
  heroImage: ImageRef
  author: AuthorSummary
  tags: Tag[]
  publishedAt: string
  updatedAt?: string
  /** Minutes. */
  readTime: number
  breaking: boolean
  top5: boolean
  /** Its place in "5 things today" (1 first), when the newsroom set one. */
  top5Rank?: number
  featured: boolean
  documentary: boolean
  type: ArticleType
  /** The time of day is not known: show the date alone. */
  dateOnly?: boolean
  /** Where the newsroom took the story from, if it gave a link. */
  sourceUrl?: string | null
  /** A video story: the length of the video, in seconds. */
  videoSeconds?: number | null
}

export interface LiveUpdate {
  _key: string
  time: string
  title: string
  body: BodyBlock[]
  pinned?: boolean
}

export interface Article extends ArticleSummary {
  body: BodyBlock[]
  liveUpdates?: LiveUpdate[]
}

export interface ScheduleSlot {
  day: DayKey
  /** "HH:MM", 24-hour, Manila time. */
  start: string
  end: string
}

export interface Episode {
  _key: string
  title: string
  /** "YYYY-MM-DD" */
  date: string
  audioUrl?: string | null
  /** Seconds. */
  duration?: number | null
  description?: string | null
  /** An episode on YouTube rather than an audio file. */
  videoId?: string | null
}

export interface ProgramSummary {
  _id: string
  title: string
  slug: string
  coverArt: ImageRef
  host: AuthorSummary | null
  streamUrl: string
  schedule: ScheduleSlot[]
}

export interface Program extends ProgramSummary {
  description: string
  episodes: Episode[]
}

export interface LiveStatus {
  /** RBAC is live: the newsroom set a Facebook or YouTube live in the admin (and has not ended it). */
  isLive: boolean
  /** Where that live is; null when none is set. */
  platform: 'facebook' | 'youtube' | null
  youtubeUrl: string
  youtubeChannelId: string
  title: string
  /** The show the admin features on the home page, in the Live band's Up next card (the head's review, R9); null: the next show on the schedule. */
  nextProgram: ProgramSummary | null
  lastStreamUrl: string | null
  /**
   * The seasonal greeting video, while switched on in the admin and not over: playing now, or
   * waiting for its start. The home page's banner plays it while nothing is live, and its Live
   * slot while RBAC is live, from its start until its end (seasonalClock.ts).
   */
  seasonal: SeasonalVideo | null
}

/** A greeting video for the season (the head's review, R7). It never turns on a LIVE badge. */
export interface SeasonalVideo {
  /** An upload (a video file), or a video on YouTube or Facebook. */
  kind: 'file' | 'youtube' | 'facebook'
  url: string
  title: string
  /** From when the site shows it (an ISO instant); null: from when it was switched on. */
  startsAt: string | null
  /** Until when (an ISO instant); null: until it is switched off or removed. */
  endsAt: string | null
  /**
   * Whether it was within those dates when the site read them. A page is drawn with it, or
   * without, as read; from then on the visitor's clock decides (seasonalClock.ts), so that it comes
   * and goes at the minute set, on a page open since before as on one the host kept from before.
   */
  showing: boolean
}

export interface OnAirSlot {
  program: ProgramSummary
  slot: ScheduleSlot
}

export interface NextSlot extends OnAirSlot {
  /** ISO instant the next slot starts. */
  startsAt: string
}

export interface Package {
  name: string
  price: string
  audience: string
  includes: string[]
  highlight: boolean
}

export interface AudienceStat {
  label: string
  value: string
  note?: string | null
}

export interface SiteSettings {
  siteName: string
  legalName: string
  foundingDate: string
  tagline: string
  description: string
  email: string
  phone: string
  address: string
  socials: SocialLink[]
  packages: Package[]
  audienceStats: AudienceStat[]
  /** The company's own words, from its official site. */
  promise: string
  metaDescription: string
  about: { intro: string[]; mission: string; vision: string }
  services: { list: string[]; cards: { title: string; text: string; image: { url: string; alt: string } }[] }
  newsletter: { title: string; text: string }
  contactLine: string
  /**
   * The home banner's ticker. Only its labels are used now (BREAKING, BREAKING NEWS, ALERT, shown
   * while stories are marked Breaking); the ticker lists those stories, not the items kept here.
   */
  ticker?: { labels: string[]; items: string[] }
}

/** An advertiser's video, shown on the Advertise page (uploaded in the admin). */
export interface AdVideo {
  id: string
  /** The business or organisation that advertises. */
  advertiser: string
  title: string
  description: string | null
  /** The video's address (/uploads/<name>.mp4 or .webm). */
  video: string
  /** The picture shown before it plays; null: the video's first frame. */
  poster: string | null
}

export interface ArticleQuery {
  section?: Section
  tag?: string
  author?: string
  offset?: number
  limit?: number
}

export interface SearchEntry {
  id: string
  title: string
  dek: string
  kicker: string
  section: Section
  tags: string[]
  href: string
  publishedAt: string
  author: string
}
