/**
 * Sanity as the content source, used when NEXT_PUBLIC_SANITY_PROJECT_ID is set.
 *
 * Every query projects Sanity's documents into the shapes in ./types, the same shapes the
 * sample content has, so pages do not know which source they are reading. Published content is
 * cached for five minutes (and refreshed at once by /api/revalidate); in draft mode the queries
 * read unpublished drafts with the read token and skip the cache.
 */
import { draftMode } from 'next/headers'
import { createClient } from 'next-sanity'
import { youtubeId } from '@/components/article/youtube'
import { apiVersion, dataset, projectId } from '@/sanity/env'
import type { ContentSource } from './index'
import { ARTICLES, AUTHORS, FACEBOOK_LIVE, LIVE_STATUS, PROGRAMS, SITE_SETTINGS, TAGS } from './sanity-queries'
import { programSummary, seedSite } from './seed'
import { readingMinutes } from './text'
import type { Article, Author, AuthorSummary, BodyBlock, Episode, ImageRef, LiveStatus, LiveUpdate, Program, SiteSettings, Tag } from './types'

const client = createClient({ projectId, dataset, apiVersion, useCdn: true, perspective: 'published' })

async function inDraftMode(): Promise<boolean> {
  try {
    return (await draftMode()).isEnabled
  } catch {
    // Outside a request (during the build, for example) there is no draft mode.
    return false
  }
}

async function query<T>(groq: string): Promise<T> {
  const token = process.env.SANITY_API_READ_TOKEN
  const preview = Boolean(token) && (await inDraftMode())
  if (preview) {
    return client.withConfig({ token, useCdn: false, perspective: 'drafts' }).fetch<T>(groq, { preview: true }, { cache: 'no-store' })
  }
  return client.fetch<T>(groq, { preview: false }, { next: { revalidate: 300, tags: ['sanity'] } })
}

// ── shaping ────────────────────────────────────────────────────────────────

type RawAuthor = Omit<AuthorSummary, 'initials'>

/** "Marisol Dagohoy" → "MD" */
function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return ''
  const first = words[0][0]
  const last = words.length > 1 ? words[words.length - 1][0] : ''
  return (first + last).toUpperCase()
}

const NEWSROOM: AuthorSummary = { name: 'RBAC News', slug: '', role: '', initials: 'RN', avatar: null }

function shapeAuthor(raw: RawAuthor | null): AuthorSummary {
  return raw?.name ? { ...raw, initials: initials(raw.name) } : NEWSROOM
}

const emptyImage: ImageRef = { url: '', alt: '' }

/** Pinned updates first, then newest first: the order the live blog shows. */
function sortUpdates(updates: LiveUpdate[]): LiveUpdate[] {
  return [...updates].sort((a, b) => (Boolean(a.pinned) !== Boolean(b.pinned) ? (a.pinned ? -1 : 1) : b.time.localeCompare(a.time)))
}

interface RawArticle extends Omit<Article, 'author' | 'readTime' | 'heroImage' | 'updatedAt' | 'liveUpdates' | 'dateOnly' | 'sourceUrl' | 'videoSeconds'> {
  author: RawAuthor | null
  heroImage: ImageRef | null
  updatedAt: string | null
  liveUpdates: (Omit<LiveUpdate, 'pinned'> & { pinned: boolean | null })[] | null
  dateOnly: boolean
  sourceUrl: string | null
  videoSeconds: number | null
}

function shapeArticle(raw: RawArticle): Article {
  const { author, heroImage, updatedAt, liveUpdates, dateOnly, sourceUrl, videoSeconds, ...rest } = raw
  const article: Article = {
    ...rest,
    type: rest.type === 'liveblog' ? 'liveblog' : 'standard',
    heroImage: heroImage?.url ? heroImage : emptyImage,
    author: shapeAuthor(author),
    readTime: readingMinutes(rest.body as BodyBlock[]),
  }
  if (updatedAt) article.updatedAt = updatedAt
  // Set only when there is something, as the built-in content has them.
  if (dateOnly) article.dateOnly = true
  if (sourceUrl) article.sourceUrl = sourceUrl
  if (videoSeconds) article.videoSeconds = videoSeconds
  if (liveUpdates?.length) {
    article.liveUpdates = sortUpdates(
      liveUpdates.filter((u) => u.time).map(({ pinned, ...u }) => ({ ...u, title: u.title ?? '', ...(pinned ? { pinned: true } : {}) })),
    )
  }
  return article
}

interface RawProgram extends Omit<Program, 'host' | 'coverArt' | 'episodes'> {
  host: RawAuthor | null
  hostName: string | null
  coverArt: ImageRef | null
  episodes: (Omit<Episode, 'videoId'> & { videoId: string | null })[]
}

/** A host with no author profile, shown by name. */
function namedHost(name: string): AuthorSummary {
  return { name, slug: '', role: 'Host', initials: initials(name), avatar: null }
}

/** The Studio takes an episode's YouTube address or its id; the site wants the id. */
function episodeVideoId(value: string | null): string | null {
  const text = value?.trim()
  if (!text) return null
  return /^[A-Za-z0-9_-]{11}$/.test(text) ? text : youtubeId(text)
}

const firstStart = (program: Program) => program.schedule.reduce((earliest, slot) => (slot.start < earliest ? slot.start : earliest), '99:99')

type RawSiteSettings = { [K in keyof SiteSettings]?: SiteSettings[K] | null }

// ── the source ─────────────────────────────────────────────────────────────

export const sanitySource: ContentSource = {
  async articles() {
    return (await query<RawArticle[]>(ARTICLES)).map(shapeArticle)
  },

  async authors() {
    const authors = await query<Omit<Author, 'initials'>[]>(AUTHORS)
    return authors.map((a) => ({ ...a, initials: initials(a.name) }))
  },

  async tags() {
    return query<Tag[]>(TAGS)
  },

  async programs() {
    const programs = (await query<RawProgram[]>(PROGRAMS)).map<Program>(({ hostName, episodes, ...p }) => ({
      ...p,
      host: p.host?.name ? shapeAuthor(p.host) : hostName?.trim() ? namedHost(hostName.trim()) : null,
      coverArt: p.coverArt?.url ? { ...p.coverArt, crop: '16:9' } : emptyImage,
      episodes: episodes.map(({ videoId, ...episode }) => {
        const id = episodeVideoId(videoId)
        return id ? { ...episode, videoId: id } : episode
      }),
    }))
    // Airing order: the program with the earliest slot first.
    return programs.sort((a, b) => firstStart(a).localeCompare(firstStart(b)))
  },

  async liveStatus(programs) {
    const raw = await query<{
      isLive: boolean | null
      youtubeUrl: string | null
      youtubeChannelId: string | null
      title: string | null
      nextProgram: string | null
      lastStreamUrl: string | null
    } | null>(LIVE_STATUS)
    const next = raw?.nextProgram ? programs.find((p) => p.slug === raw.nextProgram) : undefined
    const status: LiveStatus = {
      isLive: Boolean(raw?.isLive),
      platform: raw?.isLive ? 'youtube' : null,
      youtubeUrl: raw?.youtubeUrl ?? '',
      youtubeChannelId: raw?.youtubeChannelId ?? '',
      title: raw?.title ?? 'RBAC News Live',
      nextProgram: next ? programSummary(next) : null,
      lastStreamUrl: raw?.lastStreamUrl ?? null,
      seasonal: null,
    }
    return status
  },

  async siteSettings() {
    const raw = (await query<RawSiteSettings | null>(SITE_SETTINGS)) ?? {}
    // Anything the Studio leaves empty falls back to the built-in details. The company's
    // legal name and founding date are not editable fields; they always come from there.
    const filled = Object.fromEntries(Object.entries(raw).filter(([, value]) => value !== null && value !== undefined && value !== ''))
    return { ...seedSite, ...filled } as SiteSettings
  },
}

/**
 * The Facebook live address an editor set in the Studio's Live status, or null. Read fresh (not
 * from the CDN or the page cache) so the site follows within the 30 seconds /api/live/facebook is
 * cached for.
 */
export async function studioFacebookLive(): Promise<{ url: string; title: string | null } | null> {
  const token = process.env.SANITY_API_READ_TOKEN
  const raw = await client
    .withConfig({ useCdn: false, ...(token ? { token } : {}) })
    .fetch<{ facebookUrl: string | null; facebookTitle: string | null } | null>(FACEBOOK_LIVE, {}, { cache: 'no-store' })
  const url = raw?.facebookUrl?.trim()
  return url ? { url, title: raw?.facebookTitle?.trim() || null } : null
}
