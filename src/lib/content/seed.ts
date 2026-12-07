/**
 * The built-in sample content: what the live site has been running on. Dates are stored as
 * offsets and turned into instants relative to the current time, so the sample always reads
 * as fresh ("42 min ago").
 */
import articlesJson from '@/content/seed/articles.json'
import authorsJson from '@/content/seed/authors.json'
import liveJson from '@/content/seed/live.json'
import programsJson from '@/content/seed/programs.json'
import siteJson from '@/content/seed/site.json'
import tagsJson from '@/content/seed/tags.json'
import { currentTime } from '../now'
import { readingMinutes } from './text'
import type { Article, Author, AuthorSummary, BodyBlock, LiveStatus, Program, ProgramSummary, Section, SiteSettings, Tag } from './types'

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
  publishedMinutesAgo: number
  updatedMinutesAgo: number | null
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
  coverArt: Program['coverArt']
  description: string
  schedule: Program['schedule']
  streamUrl: string
  episodes: { _key: string; title: string; daysAgo: number; audioUrl?: string | null; duration?: number | null; description?: string | null }[]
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
      publishedAt: minutesAgo(now, a.publishedMinutesAgo),
      readTime: readingMinutes(a.body),
      breaking: a.breaking,
      top5: a.top5,
      featured: a.featured,
      documentary: a.documentary,
      type: a.type === 'liveblog' ? 'liveblog' : 'standard',
      body: a.body,
    }
    if (a.updatedMinutesAgo != null) article.updatedAt = minutesAgo(now, a.updatedMinutesAgo)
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
    host: p.host ? authorSummary(authorBySlug.get(p.host)!) : null,
    coverArt: p.coverArt,
    description: p.description,
    schedule: p.schedule,
    streamUrl: p.streamUrl,
    episodes: p.episodes.map((e) => ({
      _key: e._key,
      title: e.title,
      date: manilaDate(now, e.daysAgo),
      audioUrl: e.audioUrl ?? null,
      duration: e.duration ?? null,
      ...(e.description ? { description: e.description } : {}),
    })),
  }))
}

export function programSummary(p: Program): ProgramSummary {
  return { _id: p._id, title: p.title, slug: p.slug, coverArt: p.coverArt, host: p.host, streamUrl: p.streamUrl, schedule: p.schedule }
}

export function seedLiveStatus(programs: Program[]): LiveStatus {
  const next = programs.find((p) => p.slug === liveJson.nextProgram)
  return {
    isLive: liveJson.isLive,
    youtubeUrl: liveJson.youtubeUrl,
    youtubeChannelId: liveJson.youtubeChannelId,
    title: liveJson.title,
    nextProgram: next ? programSummary(next) : null,
    lastStreamUrl: liveJson.lastStreamUrl,
  }
}

export const seedSite: SiteSettings = siteJson as SiteSettings
