/**
 * The content API every page and route uses. It reads from Sanity when
 * NEXT_PUBLIC_SANITY_PROJECT_ID is set; otherwise from the Supabase project when SUPABASE_URL and
 * SUPABASE_SECRET_KEY are set (./supabase: what the newsroom keeps there through the admin,
 * /admin); and otherwise from the built-in content with the stories the newsroom wrote or changed
 * in the admin's own store laid over it.
 * The site is small, so a source returns whole collections and the filtering happens here.
 */
import { cache } from 'react'
import { currentTime } from '../now'
import { findSlots } from '../schedule'
import { SECTIONS, type Section } from '../sections'
import { usingSupabase } from '../supabase/server'
import { seasonalVideo } from '../supabase/rows'
import { programSummary, seedArticles, seedAuthors, seedLiveStatus, seedPrograms, seedSite, seedTags } from './seed'
import type {
  AdVideo,
  Article,
  ArticleQuery,
  ArticleSummary,
  Author,
  LiveStatus,
  NextSlot,
  OnAirSlot,
  Program,
  ProgramSummary,
  SearchEntry,
  SiteSettings,
  Tag,
} from './types'

export interface ContentSource {
  /** Every published article, newest first, with bodies. */
  articles(): Promise<Article[]>
  authors(): Promise<Author[]>
  tags(): Promise<Tag[]>
  programs(): Promise<Program[]>
  liveStatus(programs: Program[]): Promise<LiveStatus>
  siteSettings(): Promise<SiteSettings>
}

/** The built-in stories with what the newsroom changed in the admin (src/lib/admin/store.ts) laid over them. */
async function builtInWithAdminChanges() {
  const { readAdminStore, siteArticles } = await import('../admin/store')
  try {
    return siteArticles(seedArticles(), await readAdminStore())
  } catch (error) {
    console.error(`The admin's saved changes could not be read; showing the built-in stories: ${error instanceof Error ? error.message : error}`)
    return seedArticles()
  }
}

const seedSource: ContentSource = {
  async articles() {
    return builtInWithAdminChanges()
  },
  async authors() {
    return seedAuthors
  },
  async tags() {
    return seedTags
  },
  async programs() {
    // The built-in shows with what the newsroom changed in the admin laid over them.
    const { readAdminStore, sitePrograms } = await import('../admin/store')
    try {
      return sitePrograms(seedPrograms(), await readAdminStore())
    } catch (error) {
      console.error(`The admin's saved shows could not be read; showing the built-in ones: ${error instanceof Error ? error.message : error}`)
      return seedPrograms()
    }
  },
  async liveStatus(programs) {
    const status = seedLiveStatus(programs)
    // A live set in the admin (Facebook first, then YouTube with that video): the site is live until it is ended there.
    try {
      const { readAdminStore } = await import('../admin/store')
      const { live, youtube, seasonal, featuredProgram } = await readAdminStore()
      const featured = featuredProgram === undefined ? status.nextProgram : (programs.find((p) => p.slug === featuredProgram) ?? null)
      const withVideo = { ...status, nextProgram: featured && programSummary(featured), seasonal: seasonalVideo(seasonal, currentTime()) }
      if (live?.facebookUrl) return { ...withVideo, isLive: true, platform: 'facebook', title: live.facebookTitle || status.title }
      if (youtube?.url) return { ...withVideo, isLive: true, platform: 'youtube', youtubeUrl: youtube.url, title: youtube.title || status.title }
      return withVideo
    } catch (error) {
      console.error(`The admin's YouTube live could not be read: ${error instanceof Error ? error.message : error}`)
    }
    return status
  },
  async siteSettings() {
    return seedSite
  },
}

export const usingSanity = Boolean(process.env.NEXT_PUBLIC_SANITY_PROJECT_ID)

async function source(): Promise<ContentSource> {
  if (usingSanity) return (await import('./sanity')).sanitySource
  if (usingSupabase()) return (await import('./supabase')).supabaseSource
  return seedSource
}

const byNewest = (a: { publishedAt: string }, b: { publishedAt: string }) => b.publishedAt.localeCompare(a.publishedAt)

export function toSummary(article: Article): ArticleSummary {
  const { body: _body, liveUpdates: _live, ...summary } = article
  return summary
}

// ── articles ────────────────────────────────────────────────────────────────

export const getAllArticles = cache(async (): Promise<Article[]> => {
  const articles = await (await source()).articles()
  return [...articles].sort(byNewest)
})

export async function getArticleSummaries(): Promise<ArticleSummary[]> {
  return (await getAllArticles()).map(toSummary)
}

/** Filtered, paged list: the shape /api/articles returns. */
export async function getArticles(query: ArticleQuery = {}): Promise<{ items: ArticleSummary[]; total: number }> {
  const { section, tag, author, offset = 0, limit } = query
  const all = (await getArticleSummaries()).filter(
    (a) => (!section || a.section === section) && (!tag || a.tags.some((t) => t.slug === tag)) && (!author || a.author.slug === author),
  )
  const items = limit == null ? all.slice(offset) : all.slice(offset, offset + limit)
  return { items, total: all.length }
}

export async function getArticle(section: Section, slug: string): Promise<Article | null> {
  return (await getAllArticles()).find((a) => a.section === section && a.slug === slug) ?? null
}

export async function getBreakingArticle(): Promise<ArticleSummary | null> {
  const breaking = (await getArticleSummaries()).find((a) => a.breaking)
  return breaking ?? null
}

/** The three newest stories per section, for the header's mega menu. */
export async function getMegaMenu(): Promise<Record<Section, ArticleSummary[]>> {
  const all = await getArticleSummaries()
  return Object.fromEntries(SECTIONS.map((s) => [s, all.filter((a) => a.section === s).slice(0, 3)])) as Record<Section, ArticleSummary[]>
}

export async function getSearchIndex(): Promise<SearchEntry[]> {
  return (await getArticleSummaries()).map((a) => ({
    id: a._id,
    title: a.title,
    dek: a.dek,
    kicker: a.kicker,
    section: a.section,
    tags: a.tags.map((t) => t.name),
    href: `/${a.section}/${a.slug}`,
    publishedAt: a.publishedAt,
    author: a.author.name,
  }))
}

// ── people and topics ──────────────────────────────────────────────────────

export const getAuthors = cache(async (): Promise<Author[]> => (await source()).authors())

export async function getAuthor(slug: string): Promise<Author | null> {
  return (await getAuthors()).find((a) => a.slug === slug) ?? null
}

export const getTags = cache(async (): Promise<Tag[]> => (await source()).tags())

export async function getTag(slug: string): Promise<Tag | null> {
  return (await getTags()).find((t) => t.slug === slug) ?? null
}

// ── radio ──────────────────────────────────────────────────────────────────

export const getPrograms = cache(async (): Promise<Program[]> => (await source()).programs())

export async function getProgram(slug: string): Promise<Program | null> {
  return (await getPrograms()).find((p) => p.slug === slug) ?? null
}

export async function getProgramSummaries(): Promise<ProgramSummary[]> {
  return (await getPrograms()).map(programSummary)
}

export const getLiveStatus = cache(async (): Promise<LiveStatus> => {
  const programs = await getPrograms()
  return (await source()).liveStatus(programs)
})

/**
 * What is on air now and what starts next, by the Manila schedule. A programme counts as on air
 * only while RBAC is live (a live set in the admin): the schedule alone never turns on an "On air"
 * or a red dot anywhere (the head's review, R8). Off air, `onAir` is null and `next` is the next slot.
 */
export async function getOnAir(at: Date = currentTime()): Promise<{ onAir: OnAirSlot | null; next: NextSlot | null }> {
  const [programs, live] = await Promise.all([getProgramSummaries(), getLiveStatus()])
  const slots = findSlots(programs, at)
  return live.isLive ? slots : { onAir: null, next: slots.next }
}

// ── site ───────────────────────────────────────────────────────────────────

export const getSiteSettings = cache(async (): Promise<SiteSettings> => (await source()).siteSettings())

/** The advertisers' videos for the Advertise page, as the admin orders them (in Supabase, or in src/lib/admin/store.ts). */
export const getAdVideos = cache(async (): Promise<AdVideo[]> => {
  try {
    if (usingSupabase()) return await (await import('./supabase')).supabaseAdVideos()
    const { readAdminStore, siteAdVideos } = await import('../admin/store')
    return siteAdVideos(await readAdminStore())
  } catch (error) {
    console.error(`The advertisers' videos could not be read: ${error instanceof Error ? error.message : error}`)
    return []
  }
})

export type * from './types'
