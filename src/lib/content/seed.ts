/**
 * The built-in content. By default it is what the official site, rbacnews.com, publishes:
 * its posts, its company text and its contact details (src/content/seed, written by
 * reference/official/build-seed.mjs). Nothing in it is invented.
 *
 * NEXT_PUBLIC_RBAC_CONTENT=demo switches to the sample set in src/content/demo instead: made-up
 * stories, reporters and radio programmes that exercise every template (live blog, shows,
 * schedule, documentaries). Its dates are stored as offsets from the current time, so it always
 * reads as fresh. Never publish the site with the demo set.
 */
import demoArticlesJson from '@/content/demo/articles.json'
import demoAuthorsJson from '@/content/demo/authors.json'
import demoLiveJson from '@/content/demo/live.json'
import demoProgramsJson from '@/content/demo/programs.json'
import demoSiteJson from '@/content/demo/site.json'
import demoTagsJson from '@/content/demo/tags.json'
import officialArticlesJson from '@/content/seed/articles.json'
import officialAuthorsJson from '@/content/seed/authors.json'
import officialLiveJson from '@/content/seed/live.json'
import officialProgramsJson from '@/content/seed/programs.json'
import officialSiteJson from '@/content/seed/site.json'
import officialTagsJson from '@/content/seed/tags.json'
import { currentTime } from '../now'
import { readingMinutes } from './text'
import type { Article, Author, AuthorSummary, BodyBlock, LiveStatus, Program, ProgramSummary, Section, SiteSettings, Tag } from './types'

export const usingDemoContent = process.env.NEXT_PUBLIC_RBAC_CONTENT === 'demo'

const articlesJson: unknown = usingDemoContent ? demoArticlesJson : officialArticlesJson
const authorsJson: unknown = usingDemoContent ? demoAuthorsJson : officialAuthorsJson
const liveJson = (usingDemoContent ? demoLiveJson : officialLiveJson) as {
  isLive: boolean
  youtubeUrl: string
  youtubeChannelId: string
  title: string
  nextProgram: string | null
  lastStreamUrl: string | null
}
const programsJson: unknown = usingDemoContent ? demoProgramsJson : officialProgramsJson
const tagsJson: unknown = usingDemoContent ? demoTagsJson : officialTagsJson

interface SeedArticle {
  _id: string
  title: string
  slug: string
  section: string
  kicker: string
  dek: string
  heroImage: Article['heroImage']
  author: string
  tags: string[]
  /** A fixed instant (official content), or an offset from now (demo content). */
  publishedAt?: string
  publishedMinutesAgo?: number
  updatedMinutesAgo?: number | null
  dateOnly?: boolean
  sourceUrl?: string | null
  videoSeconds?: number | null
  type: string
  breaking: boolean
  top5: boolean
  featured: boolean
  documentary: boolean
  body: BodyBlock[]
  liveUpdates?: { _key: string; minutesAgo: number; title: string; body: BodyBlock[]; pinned: boolean }[]
}

interface SeedProgram {
  _id: string
  title: string
  slug: string
  host: string | null
  /** A host who is not one of the authors: shown by name only. */
  hostName?: string
  coverArt: Program['coverArt']
  description: string
  schedule: Program['schedule']
  streamUrl: string
  episodes: {
    _key: string
    title: string
    /** A fixed day (official content), or days before now (demo content). */
    date?: string
    daysAgo?: number
    audioUrl?: string | null
    duration?: number | null
    description?: string | null
    videoId?: string | null
  }[]
}

const minutesAgo = (now: Date, minutes: number) => new Date(now.getTime() - minutes * 60000).toISOString()

function manilaDate(now: Date, daysAgo: number): string {
  const d = new Date(now.getTime() - daysAgo * 86400000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

export const seedAuthors: Author[] = (authorsJson as Author[]).map((a) => ({ ...a }))
export const seedTags: Tag[] = tagsJson as Tag[]

export function authorSummary(a: Author): AuthorSummary {
  return { name: a.name, slug: a.slug, role: a.role, initials: a.initials, avatar: a.avatar }
}

const authorBySlug = new Map(seedAuthors.map((a) => [a.slug, a]))
const tagBySlug = new Map(seedTags.map((t) => [t.slug, t]))

export function seedArticles(now: Date = currentTime()): Article[] {
  return (articlesJson as SeedArticle[]).map((a) => {
    const article: Article = {
      _id: a._id,
      title: a.title,
      slug: a.slug,
      section: a.section as Section,
      kicker: a.kicker,
      dek: a.dek,
      heroImage: a.heroImage,
      author: authorSummary(authorBySlug.get(a.author)!),
      tags: a.tags.map((slug) => tagBySlug.get(slug)!).filter(Boolean),
      publishedAt: a.publishedAt ?? minutesAgo(now, a.publishedMinutesAgo ?? 0),
      readTime: readingMinutes(a.body),
      breaking: a.breaking,
      top5: a.top5,
      featured: a.featured,
      documentary: a.documentary,
      type: a.type === 'liveblog' ? 'liveblog' : 'standard',
      body: a.body,
    }
    if (a.updatedMinutesAgo != null) article.updatedAt = minutesAgo(now, a.updatedMinutesAgo)
    if (a.dateOnly) article.dateOnly = true
    if (a.sourceUrl) article.sourceUrl = a.sourceUrl
    if (a.videoSeconds) article.videoSeconds = a.videoSeconds
    if (a.liveUpdates) {
      article.liveUpdates = a.liveUpdates.map((u) => ({
        _key: u._key,
        time: minutesAgo(now, u.minutesAgo),
        title: u.title,
        body: u.body,
        ...(u.pinned ? { pinned: true } : {}),
      }))
    }
    return article
  })
}

export function seedPrograms(now: Date = currentTime()): Program[] {
  return (programsJson as SeedProgram[]).map((p) => ({
    _id: p._id,
    title: p.title,
    slug: p.slug,
    host: p.host
      ? authorSummary(authorBySlug.get(p.host)!)
      : p.hostName
        ? { name: p.hostName, slug: '', role: 'Host', avatar: null, initials: p.hostName.split(/\s+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).join('').slice(0, 2) }
        : null,
    coverArt: p.coverArt,
    description: p.description,
    schedule: p.schedule,
    streamUrl: p.streamUrl,
    episodes: p.episodes.map((e) => ({
      _key: e._key,
      title: e.title,
      date: e.date ?? manilaDate(now, e.daysAgo ?? 0),
      audioUrl: e.audioUrl ?? null,
      duration: e.duration ?? null,
      ...(e.description ? { description: e.description } : {}),
      ...(e.videoId ? { videoId: e.videoId } : {}),
    })),
  }))
}

export function programSummary(p: ProgramSummary): ProgramSummary {
  return { _id: p._id, title: p.title, slug: p.slug, coverArt: p.coverArt, host: p.host, streamUrl: p.streamUrl, schedule: p.schedule }
}

/** The slug of the show the built-in content features on the home page (Up next), if any. */
export const seedFeaturedProgram: string | null = liveJson.nextProgram

export function seedLiveStatus(programs: Program[]): LiveStatus {
  const next = programs.find((p) => p.slug === liveJson.nextProgram)
  return {
    isLive: liveJson.isLive,
    platform: liveJson.isLive ? 'youtube' : null,
    youtubeUrl: liveJson.youtubeUrl,
    youtubeChannelId: liveJson.youtubeChannelId,
    title: liveJson.title,
    nextProgram: next ? programSummary(next) : null,
    lastStreamUrl: liveJson.lastStreamUrl,
    seasonal: null,
  }
}

/** The company's facts and words always come from the official site; the demo set only adds its sample rate card and accounts. */
export const seedSite: SiteSettings = usingDemoContent
  ? ({ ...officialSiteJson, ...demoSiteJson } as unknown as SiteSettings)
  : (officialSiteJson as unknown as SiteSettings)
