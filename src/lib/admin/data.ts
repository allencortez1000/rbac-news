/**
 * What the admin reads and saves. With a Supabase project set up (SUPABASE_URL and
 * SUPABASE_SECRET_KEY, src/lib/supabase/server.ts), everything is there: stories, the live
 * addresses, advertisers' videos, accounts, and the uploaded pictures and videos (the bucket
 * "uploads"). Without it, the admin's own store (./store: .data/admin.json on a computer, Netlify
 * Blobs on Netlify) and the accounts in ./users.ts.
 *
 * The admin's pages and actions use this file only, never ./store directly.
 */
import { seedArticles, seedFeaturedProgram, seedPrograms } from '../content/seed'
import { readingMinutes } from '../content/text'
import {
  adToRow,
  articleToRow,
  authorSummary,
  iso,
  programToRow,
  rowToAdminLive,
  rowToArticle,
  rowToProgram,
  rowToStoredAd,
  storyOrigin,
  type AdRow,
  type ArticleRow,
  type AuthorRow,
  type EpisodeRow,
  type LiveRow,
  type ProgramRow,
  type TagRow,
} from '../supabase/rows'
import { SUPABASE_UPLOAD_MAX_BYTES, UPLOADS_BUCKET, allRows as every, must, publicUploadUrl, supabase, usingSupabase } from '../supabase/server'
import { FILLER_WINDOW_MS, dueNow, isSchedule, isScheduled, type ScheduleEntry } from './scheduled'
import * as legacy from './store'
import type { AdminProgram, AdminStore, AdminStory, StoredAdVideo, StoredArticle, StoredProgram } from './store'
import { NETLIFY_VIDEO_MAX_BYTES, SERVED_TYPES, STORAGE_CACHE_SECONDS, VIDEO_MAX_BYTES, looksLikeVideo, uploadName } from './uploads'
import { findAdminUser, type AdminUser } from './users'

export { usingSupabase }

/** Where the admin saves, for its pages: "supabase", "netlify" (Netlify Blobs) or "files" (.data). */
export function savesTo(): 'supabase' | 'netlify' | 'files' {
  if (usingSupabase()) return 'supabase'
  return legacy.usingNetlifyBlobs() ? 'netlify' : 'files'
}

const db = () => supabase('fresh')

// ── accounts ──────────────────────────────────────────────────────────────

/** The account a username belongs to (whatever the case of its letters), or undefined. */
export async function findAccount(username: string): Promise<AdminUser | undefined> {
  if (!usingSupabase()) return findAdminUser(username)
  const wanted = username.trim().toLowerCase()
  if (!wanted) return undefined
  const row = must(
    await db().from('admin_users').select('username,name,password_hash').eq('username', wanted).maybeSingle<{ username: string; name: string; password_hash: string }>(),
    'reading the accounts',
  )
  return row ? { username: row.username, name: row.name, passwordHash: row.password_hash } : undefined
}

// ── stories ───────────────────────────────────────────────────────────────

/** Every story the admin manages, hidden ones included, newest first. */
export async function listStories(): Promise<AdminStory[]> {
  if (!usingSupabase()) {
    return legacy.adminStories(seedArticles(), await legacy.readAdminStore()).sort((a, b) => b.article.publishedAt.localeCompare(a.article.publishedAt))
  }
  const [rows, authors, tags] = await Promise.all([
    every<ArticleRow>((from, to) => db().from('articles').select('*').order('published_at', { ascending: false }).order('id').range(from, to), 'reading the stories'),
    every<AuthorRow>((from, to) => db().from('authors').select('*').order('slug').range(from, to), 'reading the authors'),
    every<TagRow>((from, to) => db().from('tags').select('slug,name').order('slug').range(from, to), 'reading the tags'),
  ])
  const lookups = { authors: new Map(authors.map((a) => [a.slug, authorSummary(a)] as const)), tags: new Map(tags.map((t) => [t.slug, t] as const)), readingMinutes }
  return rows.map((row) => ({
    article: rowToArticle(row, lookups),
    origin: storyOrigin(row),
    published: row.published,
    schedule: !row.published && isSchedule(row.schedule) ? row.schedule : null,
    filler: Boolean(row.filler),
    savedAt: iso(row.saved_at),
    savedBy: row.saved_by,
  }))
}

/** Saves a story written or changed in the admin. `existing` is the story it changes, or null for a new one. */
export async function putStory(article: StoredArticle, existing: AdminStory | null): Promise<void> {
  if (!usingSupabase()) {
    await legacy.updateAdminStore((store) => {
      store.articles[article._id] = article
    })
    return
  }
  const origin = existing && existing.origin !== 'new' ? 'built-in' : 'admin'
  const row = articleToRow(article, { published: article.published, origin, savedAt: article.savedAt, savedBy: article.savedBy, schedule: article.schedule, filler: article.filler })
  must(await db().from('articles').upsert(row), 'saving the story')
}

const scheduleEntry = (story: AdminStory): ScheduleEntry => ({
  id: story.article._id,
  publishedAt: story.article.publishedAt,
  published: story.published,
  schedule: story.schedule,
  filler: story.filler,
})

type ScheduleRow = Pick<ArticleRow, 'id' | 'published_at' | 'published' | 'schedule' | 'filler'>

/**
 * Puts out the scheduled stories whose time has come, and keeps out the hourly fillers that another
 * story made unneeded (the head's review, R4; the rules are in ./scheduled.ts). Only stories still
 * waiting change: one cancelled or moved meanwhile stays as it was saved. Returns what it changed.
 */
export async function publishDueStories(now: Date): Promise<{ published: string[]; skipped: string[] }> {
  if (!usingSupabase()) {
    const { publish, skip } = dueNow((await listStories()).map(scheduleEntry), now)
    if (publish.length || skip.length) {
      await legacy.updateAdminStore((store) => {
        for (const id of [...publish, ...skip]) {
          const stored = store.articles[id]
          if (!stored || !isScheduled({ published: stored.published, schedule: stored.schedule ?? null })) continue
          store.articles[id] = publish.includes(id) ? { ...stored, published: true, schedule: null } : { ...stored, schedule: 'skipped' }
        }
      })
    }
    return { published: publish, skipped: skip }
  }
  const columns = 'id,published_at,published,schedule,filler'
  const due = must(
    await db().from('articles').select(columns).eq('schedule', 'scheduled').eq('published', false).lte('published_at', now.toISOString()).order('published_at').returns<ScheduleRow[]>(),
    'reading the scheduled stories',
  )
  if (due.length === 0) return { published: [], skipped: [] }
  // The stories that went out in the hour before the earliest one due: those keep hourly fillers out.
  const since = new Date(Date.parse(due[0].published_at) - FILLER_WINDOW_MS).toISOString()
  const recent = must(
    await db().from('articles').select(columns).eq('published', true).eq('filler', false).gt('published_at', since).lte('published_at', now.toISOString()).returns<ScheduleRow[]>(),
    'reading the stories of the past hour',
  )
  const { publish, skip } = dueNow(
    [...due, ...recent].map((row) => ({
      id: row.id,
      publishedAt: iso(row.published_at),
      published: row.published,
      schedule: isSchedule(row.schedule) ? row.schedule : null,
      filler: Boolean(row.filler),
    })),
    now,
  )
  const change = (ids: string[], values: Partial<ArticleRow>) =>
    db().from('articles').update(values).in('id', ids).eq('schedule', 'scheduled').eq('published', false).lte('published_at', now.toISOString())
  if (publish.length) must(await change(publish, { published: true, schedule: null }), 'putting out the scheduled stories')
  if (skip.length) must(await change(skip, { schedule: 'skipped' }), 'keeping out the hourly fillers')
  return { published: publish, skipped: skip }
}

/** Gives today's "5 things today" picks their places, in the order given (1 first). */
export async function setPickOrder(ids: string[], username: string): Promise<void> {
  if (!usingSupabase()) {
    const stories = await listStories()
    await legacy.updateAdminStore((store) => {
      ids.forEach((id, index) => {
        const saved = store.articles[id]
        const story = stories.find((s) => s.article._id === id)
        if (saved) store.articles[id] = { ...saved, top5Rank: index + 1 }
        else if (story) store.articles[id] = { ...story.article, top5Rank: index + 1, published: story.published, savedAt: new Date().toISOString(), savedBy: username }
      })
    })
    return
  }
  await Promise.all(ids.map(async (id, index) => must(await db().from('articles').update({ top5_rank: index + 1 }).eq('id', id), 'ordering “5 things today”')))
}

/** Deletes a story for good (one that came with the site too). */
export async function removeStory(id: string): Promise<void> {
  if (!usingSupabase()) {
    const builtIn = seedArticles().some((a) => a._id === id)
    await legacy.updateAdminStore((store) => {
      delete store.articles[id]
      if (builtIn && !store.deleted.includes(id)) store.deleted.push(id)
    })
    return
  }
  must(await db().from('articles').delete().eq('id', id), 'deleting the story')
}

// ── shows ─────────────────────────────────────────────────────────────────

async function programRows(): Promise<ProgramRow[]> {
  return every<ProgramRow>((from, to) => db().from('programs').select('*').order('position').order('slug').range(from, to), 'reading the shows')
}

/** Every show, with its past episodes, in the order they were added. */
export async function listPrograms(): Promise<AdminProgram[]> {
  if (!usingSupabase()) return legacy.adminPrograms(seedPrograms(), await legacy.readAdminStore())
  const [programs, episodes, authors] = await Promise.all([
    programRows(),
    every<EpisodeRow>((from, to) => db().from('episodes').select('*').order('program_id').order('key').range(from, to), 'reading the episodes'),
    every<AuthorRow>((from, to) => db().from('authors').select('*').order('slug').range(from, to), 'reading the authors'),
  ])
  const hosts = new Map(authors.map((a) => [a.slug, authorSummary(a)] as const))
  // The database keeps no record of who saved a show, or when.
  return programs.map((row) => ({ program: rowToProgram(row, episodes.filter((e) => e.program_id === row.id), hosts), savedAt: null, savedBy: null }))
}

/** Saves a show written or changed in the admin (its past episodes stay as they are). A new one comes last. */
export async function putProgram(program: StoredProgram): Promise<void> {
  if (!usingSupabase()) {
    await legacy.updateAdminStore((store) => {
      store.programs[program._id] = program
    })
    return
  }
  const rows = await programRows()
  const existing = rows.find((row) => row.id === program._id)
  const position = existing ? existing.position : rows.length ? Math.max(...rows.map((row) => row.position)) + 1 : 0
  const { savedAt: _savedAt, savedBy: _savedBy, ...show } = program
  must(await db().from('programs').upsert(programToRow(show, position)), 'saving the show')
}

/** Deletes a show for good, with its past episodes (one that came with the site too). */
export async function removeProgram(id: string): Promise<void> {
  if (!usingSupabase()) {
    const builtIn = seedPrograms().some((p) => p._id === id)
    await legacy.updateAdminStore((store) => {
      delete store.programs[id]
      if (builtIn && !store.deletedPrograms.includes(id)) store.deletedPrograms.push(id)
    })
    return
  }
  must(await db().from('programs').delete().eq('id', id), 'deleting the show')
}

/** The slug of the show the home page features (Up next), or null for none. */
export async function readFeaturedProgram(): Promise<string | null> {
  if (!usingSupabase()) {
    const { featuredProgram } = await legacy.readAdminStore()
    return featuredProgram === undefined ? seedFeaturedProgram : featuredProgram
  }
  const row = must(await db().from('live_settings').select('next_program_slug').eq('id', 1).maybeSingle<Pick<LiveRow, 'next_program_slug'>>(), 'reading the featured show')
  return row?.next_program_slug ?? null
}

/** Features a show on the home page, by its slug, or with null features none (the next show on the schedule shows instead). */
export async function putFeaturedProgram(slug: string | null, username: string): Promise<void> {
  if (!usingSupabase()) {
    await legacy.updateAdminStore((store) => {
      store.featuredProgram = slug
    })
    return
  }
  must(await db().from('live_settings').upsert({ id: 1, next_program_slug: slug, updated_at: new Date().toISOString(), updated_by: username }), 'saving the featured show')
}

// ── live ──────────────────────────────────────────────────────────────────

export type AdminLive = Pick<AdminStore, 'live' | 'youtube' | 'seasonal'>

/** The Facebook and YouTube lives and the seasonal video set in the admin. */
export async function readLive(): Promise<AdminLive> {
  if (!usingSupabase()) {
    const { live, youtube, seasonal } = await legacy.readAdminStore()
    return { live, youtube, seasonal }
  }
  return rowToAdminLive(must(await db().from('live_settings').select('*').eq('id', 1).maybeSingle<LiveRow>(), 'reading the live settings'))
}

/** Sets, or with null ends, the Facebook or the YouTube live. */
export async function putLive(platform: 'facebook' | 'youtube', value: { url: string; title: string } | null, username: string): Promise<void> {
  if (!usingSupabase()) {
    await legacy.updateAdminStore((store) => {
      if (platform === 'youtube') store.youtube = value
      else store.live = value ? { facebookUrl: value.url, facebookTitle: value.title } : null
    })
    return
  }
  const change =
    platform === 'youtube' ? { youtube_url: value?.url ?? null, youtube_title: value?.title || null } : { facebook_url: value?.url ?? null, facebook_title: value?.title || null }
  must(await db().from('live_settings').upsert({ id: 1, ...change, updated_at: new Date().toISOString(), updated_by: username }), 'saving the live')
}

/** Saves the seasonal video (its address, title, whether the home page shows it, and its dates), or with null removes it. */
export async function putSeasonal(value: AdminStore['seasonal'], username: string): Promise<void> {
  if (!usingSupabase()) {
    await legacy.updateAdminStore((store) => {
      store.seasonal = value
    })
    return
  }
  const change = {
    seasonal_video_url: value?.url ?? null,
    seasonal_video_title: value?.title || null,
    seasonal_video_on: Boolean(value?.on),
    seasonal_video_starts_at: value?.startsAt ?? null,
    seasonal_video_ends_at: value?.endsAt ?? null,
  }
  must(await db().from('live_settings').upsert({ id: 1, ...change, updated_at: new Date().toISOString(), updated_by: username }), 'saving the seasonal video')
}

// ── advertisers' videos ───────────────────────────────────────────────────

async function adRows(): Promise<AdRow[]> {
  return every<AdRow>((from, to) => db().from('ad_videos').select('*').order('position').order('id').range(from, to), 'reading the advertisers’ videos')
}

/** The advertisers' videos, hidden ones included, in the order of the Advertise page. */
export async function listAds(): Promise<StoredAdVideo[]> {
  if (!usingSupabase()) return (await legacy.readAdminStore()).ads
  return (await adRows()).map(rowToStoredAd)
}

/** Saves a video's details. A new one goes first on the page. */
export async function putAd(ad: StoredAdVideo): Promise<void> {
  if (!usingSupabase()) {
    await legacy.updateAdminStore((store) => {
      const at = store.ads.findIndex((a) => a.id === ad.id)
      if (at === -1) store.ads.unshift(ad)
      else store.ads[at] = ad
    })
    return
  }
  const rows = await adRows()
  const existing = rows.find((row) => row.id === ad.id)
  const position = existing ? existing.position : rows.length ? Math.min(...rows.map((row) => row.position)) - 1 : 0
  must(await db().from('ad_videos').upsert(adToRow(ad, position)), 'saving the video')
}

/** Deletes a video's details; answers them, so its files can be deleted too. */
export async function removeAd(id: string): Promise<StoredAdVideo | undefined> {
  if (!usingSupabase()) {
    let removed: StoredAdVideo | undefined
    await legacy.updateAdminStore((store) => {
      removed = store.ads.find((ad) => ad.id === id)
      store.ads = store.ads.filter((ad) => ad.id !== id)
    })
    return removed
  }
  const rows = must(await db().from('ad_videos').delete().eq('id', id).select('*'), 'deleting the video') as AdRow[]
  return rows[0] ? rowToStoredAd(rows[0]) : undefined
}

/** Moves a video one place earlier (-1) or later (+1) on the page. */
export async function moveAd(id: string, step: -1 | 1): Promise<void> {
  if (!usingSupabase()) {
    await legacy.updateAdminStore((store) => {
      const at = store.ads.findIndex((ad) => ad.id === id)
      const to = at + step
      if (at === -1 || to < 0 || to >= store.ads.length) return
      ;[store.ads[at], store.ads[to]] = [store.ads[to], store.ads[at]]
    })
    return
  }
  const rows = await adRows()
  const at = rows.findIndex((row) => row.id === id)
  const to = at + step
  if (at === -1 || to < 0 || to >= rows.length) return
  ;[rows[at], rows[to]] = [rows[to], rows[at]]
  // Numbered again from 0, so two videos never share a place.
  await Promise.all(
    rows.map(async (row, position) => {
      if (row.position !== position) must(await db().from('ad_videos').update({ position }).eq('id', row.id), 'moving the video')
    }),
  )
}

// ── uploads ───────────────────────────────────────────────────────────────

const typeOf = (name: string) => SERVED_TYPES[name.slice(name.lastIndexOf('.') + 1)] ?? 'application/octet-stream'

/** Keeps an uploaded picture or video under `name` (see uploadName in ./uploads). */
export async function keepUpload(name: string, data: Uint8Array<ArrayBuffer>): Promise<void> {
  if (!usingSupabase()) return legacy.saveUpload(name, data)
  if (!uploadName(`/uploads/${name}`)) throw new Error(`Not an upload's name: ${name}`)
  const { error } = await db().storage.from(UPLOADS_BUCKET).upload(name, data, { contentType: typeOf(name), cacheControl: String(STORAGE_CACHE_SECONDS), upsert: false })
  if (error) throw new Error(`Supabase, keeping ${name}: ${error.message}`)
}

/** Whether an upload is kept under `name`. */
export async function hasUpload(name: string): Promise<boolean> {
  if (!usingSupabase()) return legacy.uploadExists(name)
  if (!uploadName(`/uploads/${name}`)) return false
  // False for a file that is not there; other problems are thrown.
  const { data } = await db().storage.from(UPLOADS_BUCKET).exists(name)
  return data
}

/** Deletes an upload no longer used. Null, or a file already gone, is left alone. */
export async function dropUpload(name: string | null): Promise<void> {
  if (!usingSupabase()) return legacy.removeUpload(name)
  if (!name || !uploadName(`/uploads/${name}`)) return
  const { error } = await db().storage.from(UPLOADS_BUCKET).remove([name])
  if (error) throw new Error(`Supabase, deleting ${name}: ${error.message}`)
}

/** The largest advertiser's video this site takes. */
export function videoMaxBytes(): number {
  if (usingSupabase()) return SUPABASE_UPLOAD_MAX_BYTES
  return legacy.usingNetlifyBlobs() ? NETLIFY_VIDEO_MAX_BYTES : VIDEO_MAX_BYTES
}

/**
 * With Supabase, the admin's browser sends a video straight to the storage, at a one-time
 * address (valid for two hours) for that one file: it never passes through the site's server,
 * whose functions on Netlify take about 6 MB at most.
 */
export async function directUploadAddress(name: string): Promise<string> {
  const { data, error } = await db().storage.from(UPLOADS_BUCKET).createSignedUploadUrl(name)
  if (error || !data) throw new Error(`Supabase, preparing the upload of ${name}: ${error?.message ?? 'no answer'}`)
  return data.signedUrl
}

/**
 * Whether a video sent straight to the storage is there and is really a video (its first bytes),
 * so nothing else is kept under a video's name. One that is not is deleted.
 */
export async function checkUploadedVideo(name: string): Promise<'ok' | 'missing' | 'not-video'> {
  if (!(await hasUpload(name))) return 'missing'
  if (!usingSupabase()) return 'ok'
  const response = await fetch(publicUploadUrl(name), { headers: { Range: 'bytes=0-15' }, cache: 'no-store' })
  if (!response.ok) throw new Error(`Supabase, reading the start of ${name}: ${response.status}`)
  const head = new Uint8Array(await response.arrayBuffer()).subarray(0, 16)
  if (looksLikeVideo(head, name.slice(name.lastIndexOf('.') + 1))) return 'ok'
  await dropUpload(name).catch(() => undefined)
  return 'not-video'
}

// ── what was saved before Supabase ────────────────────────────────────────

export interface LegacyChanges {
  stories: number
  deleted: number
  ads: number
  live: boolean
  /** The uploads they use. */
  files: string[]
}

function legacyFiles(store: AdminStore): string[] {
  const names = [...Object.values(store.articles).map((a) => a.heroImage.url), ...store.ads.flatMap((ad) => [ad.video, ad.poster])].map(uploadName)
  return [...new Set(names.filter((name): name is string => name !== null))]
}

/**
 * What the admin saved in its own store (on Netlify, Netlify Blobs) before the site had a Supabase
 * project, and that is not copied into it yet; null when there is nothing to copy.
 */
export async function legacyChanges(): Promise<LegacyChanges | null> {
  if (!usingSupabase()) return null
  let store: AdminStore
  try {
    if (await legacy.readImportMarker()) return null
    store = await legacy.readAdminStore()
  } catch {
    return null
  }
  const changes = {
    stories: Object.keys(store.articles).length,
    deleted: store.deleted.length,
    ads: store.ads.length,
    live: Boolean(store.live || store.youtube),
    files: legacyFiles(store),
  }
  return changes.stories || changes.deleted || changes.ads || changes.live ? changes : null
}

/**
 * Copies what the admin saved before into the Supabase project: its files first, then its stories,
 * deletions, lives and videos. Done once: after that (or with nothing to copy) it changes nothing,
 * so a second press never undoes what was changed in the database since.
 */
export async function importLegacyChanges(username: string): Promise<LegacyChanges> {
  const changes = await legacyChanges()
  if (!changes) return { stories: 0, deleted: 0, ads: 0, live: false, files: [] }
  const store = await legacy.readAdminStore()

  for (const name of changes.files) {
    if (await hasUpload(name)) continue
    const data = await legacy.readUpload(name)
    if (data) await keepUpload(name, data)
  }

  const builtIn = new Set(seedArticles().map((a) => a._id))
  const stories = Object.values(store.articles).map((a) =>
    articleToRow(a, { published: a.published, origin: builtIn.has(a._id) ? 'built-in' : 'admin', savedAt: a.savedAt, savedBy: a.savedBy }),
  )
  if (stories.length) must(await db().from('articles').upsert(stories), 'copying the stories')
  if (store.deleted.length) must(await db().from('articles').delete().in('id', store.deleted), 'deleting the stories deleted before')

  if (store.live) await putLive('facebook', { url: store.live.facebookUrl, title: store.live.facebookTitle }, username)
  if (store.youtube) await putLive('youtube', store.youtube, username)

  if (store.ads.length) {
    // Before the videos already in the database, in their order.
    const rows = await adRows()
    const first = rows.length ? Math.min(...rows.map((row) => row.position)) : 0
    must(await db().from('ad_videos').upsert(store.ads.map((ad, index) => adToRow(ad, first - store.ads.length + index))), 'copying the videos')
  }

  await legacy.writeImportMarker({ at: new Date().toISOString(), by: username })
  return changes
}
