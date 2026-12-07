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
import { apiVersion, dataset, projectId } from '@/sanity/env'
import type { ContentSource } from './index'
import { ARTICLES, AUTHORS, LIVE_STATUS, PROGRAMS, SITE_SETTINGS, TAGS } from './sanity-queries'
import { programSummary, seedSite } from './seed'
import { readingMinutes } from './text'
import type { Article, Author, AuthorSummary, BodyBlock, ImageRef, LiveStatus, LiveUpdate, Program, SiteSettings, Tag } from './types'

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

interface RawArticle extends Omit<Article, 'author' | 'readTime' | 'heroImage' | 'updatedAt' | 'liveUpdates'> {
  author: RawAuthor | null
  heroImage: ImageRef | null
  updatedAt: string | null
  liveUpdates: (Omit<LiveUpdate, 'pinned'> & { pinned: boolean | null })[] | null
}

function shapeArticle(raw: RawArticle): Article {
  const { author, heroImage, updatedAt, liveUpdates, ...rest } = raw
  const article: Article = {
    ...rest,
    type: rest.type === 'liveblog' ? 'liveblog' : 'standard',
    heroImage: heroImage?.url ? heroImage : emptyImage,
    author: shapeAuthor(author),
    readTime: readingMinutes(rest.body as BodyBlock[]),
  }
  if (updatedAt) article.updatedAt = updatedAt
  if (liveUpdates?.length) {
    article.liveUpdates = sortUpdates(
      liveUpdates.filter((u) => u.time).map(({ pinned, ...u }) => ({ ...u, title: u.title ?? '', ...(pinned ? { pinned: true } : {}) })),
    )
  }
  return article
}

interface RawProgram extends Omit<Program, 'host' | 'coverArt'> {
  host: RawAuthor | null
  coverArt: ImageRef | null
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
    const programs = (await query<RawProgram[]>(PROGRAMS)).map<Program>((p) => ({
      ...p,
      host: p.host?.name ? shapeAuthor(p.host) : null,
      coverArt: p.coverArt?.url ? { ...p.coverArt, crop: '1:1' } : emptyImage,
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
      youtubeUrl: raw?.youtubeUrl ?? '',
      youtubeChannelId: raw?.youtubeChannelId ?? '',
      title: raw?.title ?? 'RBAC News Live',
      nextProgram: next ? programSummary(next) : null,
      lastStreamUrl: raw?.lastStreamUrl ?? null,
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
