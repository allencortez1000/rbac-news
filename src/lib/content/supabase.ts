/**
 * Supabase as the content source, used when SUPABASE_URL and SUPABASE_SECRET_KEY are set (and
 * Sanity is not): the stories, people, programmes, live settings and site settings in the
 * project's tables (supabase/migrations), which the admin (/admin) writes.
 *
 * Reads go through Next.js's data cache (src/lib/supabase/server.ts): kept for five minutes, and
 * refreshed at once when the admin saves, so pages and the live checks of every open page do not
 * each ask the database. When the database cannot be read, the error is thrown: the site then
 * keeps showing the pages it already has, rather than the built-in content.
 */
import { uploadName } from '../admin/uploads'
import { currentTime } from '../now'
import {
  authorSummary,
  rowToAdVideo,
  rowToArticle,
  rowToAuthor,
  rowToLiveStatus,
  rowToProgram,
  rowToSite,
  type AdRow,
  type ArticleRow,
  type AuthorRow,
  type EpisodeRow,
  type LiveRow,
  type ProgramRow,
  type SiteRow,
  type TagRow,
} from '../supabase/rows'
import { allRows, must, publicUploadUrl, supabase } from '../supabase/server'
import type { ContentSource } from './index'
import { programSummary, seedLiveStatus, seedSite } from './seed'
import { readingMinutes } from './text'
import type { AdVideo, Article, AuthorSummary } from './types'

const db = () => supabase('cached')

/** An upload's own address (/uploads/<name>) as the storage's, so pictures and videos do not pass through the site's server. */
function direct(url: string): string
function direct(url: string | null): string | null
function direct(url: string | null): string | null {
  const name = uploadName(url)
  return name ? publicUploadUrl(name) : url
}

function withDirectPicture(article: Article): Article {
  const url = direct(article.heroImage.url)
  return url === article.heroImage.url ? article : { ...article, heroImage: { ...article.heroImage, url } }
}

const ARTICLE_COLUMNS =
  'id,section,slug,title,kicker,dek,hero_image,author_slug,tags,published_at,updated_at,date_only,type,breaking,top5,top5_rank,featured,documentary,source_url,video_seconds,body,live_updates,published,origin,saved_at,saved_by'

const authorRows = () => allRows<AuthorRow>((from, to) => db().from('authors').select('slug,name,role,initials,avatar,bio,socials').order('created_at').order('slug').range(from, to), 'reading the authors')
const tagRows = () => allRows<TagRow>((from, to) => db().from('tags').select('slug,name').order('name').range(from, to), 'reading the tags')

async function liveRow(): Promise<LiveRow | null> {
  return must(await db().from('live_settings').select('*').eq('id', 1).maybeSingle<LiveRow>(), 'reading the live settings')
}

export const supabaseSource: ContentSource = {
  async articles() {
    const [rows, authors, tags] = await Promise.all([
      allRows<ArticleRow>((from, to) => db().from('articles').select(ARTICLE_COLUMNS).eq('published', true).order('published_at', { ascending: false }).order('id').range(from, to), 'reading the stories'),
      authorRows(),
      tagRows(),
    ])
    const lookups = { authors: new Map(authors.map((a): [string, AuthorSummary] => [a.slug, authorSummary(a)])), tags: new Map(tags.map((t) => [t.slug, t])), readingMinutes }
    return rows.map((row) => withDirectPicture(rowToArticle(row, lookups)))
  },

  async authors() {
    return (await authorRows()).map(rowToAuthor)
  },

  async tags() {
    return tagRows()
  },

  async programs() {
    const [programs, episodes, authors] = await Promise.all([
      allRows<ProgramRow>((from, to) => db().from('programs').select('*').order('position').order('slug').range(from, to), 'reading the programmes'),
      allRows<EpisodeRow>((from, to) => db().from('episodes').select('*').order('program_id').order('key').range(from, to), 'reading the episodes'),
      authorRows(),
    ])
    const hosts = new Map(authors.map((a): [string, AuthorSummary] => [a.slug, authorSummary(a)]))
    return programs.map((p) => {
      const program = rowToProgram(p, episodes.filter((e) => e.program_id === p.id), hosts)
      // A picture uploaded in the admin, from the storage.
      const url = direct(program.coverArt.url)
      return url === program.coverArt.url ? program : { ...program, coverArt: { ...program.coverArt, url } }
    })
  },

  async liveStatus(programs) {
    const row = await liveRow()
    if (!row) return seedLiveStatus(programs)
    const next = row.next_program_slug ? programs.find((p) => p.slug === row.next_program_slug) : undefined
    const status = rowToLiveStatus(row, next ? programSummary(next) : null, currentTime())
    return status.seasonal?.kind === 'file' ? { ...status, seasonal: { ...status.seasonal, url: direct(status.seasonal.url) } } : status
  },

  async siteSettings() {
    const row = must(await db().from('site_settings').select('*').eq('id', 1).maybeSingle<SiteRow>(), 'reading the site settings')
    return row ? rowToSite(row) : seedSite
  },
}

/** The advertisers' videos the Advertise page shows, in the admin's order. */
export async function supabaseAdVideos(): Promise<AdVideo[]> {
  const rows = await allRows<AdRow>((from, to) => db().from('ad_videos').select('*').eq('published', true).order('position').order('id').range(from, to), 'reading the advertisers’ videos')
  return rows.map((row) => {
    const ad = rowToAdVideo(row)
    return { ...ad, video: direct(ad.video), poster: direct(ad.poster) }
  })
}

/** The Facebook live address set in the admin, or null (for /api/live/facebook). */
export async function supabaseFacebookLive(): Promise<{ url: string; title: string | null } | null> {
  const row = await liveRow()
  const url = row?.facebook_url?.trim()
  return url ? { url, title: row?.facebook_title?.trim() || null } : null
}
