/**
 * What the newsroom changes in the admin, when the site has no Supabase project set up
 * (SUPABASE_URL, SUPABASE_SECRET_KEY): the site then shows the built-in stories with these changes
 * laid over them. With Supabase set up, the admin saves there instead (./data.ts), and what was
 * saved here before is copied into it once, from the admin's Stories page.
 *
 * - On a computer (npm run dev, npm start): a JSON file, .data/admin.json, with the uploaded
 *   pictures and videos beside it in .data/uploads (ADMIN_DATA_DIR moves the folder).
 * - On Netlify, whose disk is read-only: Netlify Blobs, the host's own storage, which Netlify sets
 *   up by itself (the stores "rbac-admin" and "rbac-uploads", kept across deploys). The two do not
 *   share: what is saved on a computer is not on Netlify, and the other way round.
 *
 * No import from this project, so the tests can load this file as it is (tests/admin.test.mjs).
 */
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { getStore } from '@netlify/blobs'
import type { AdVideo, Article, Program } from '../content/types'
import type { Schedule } from './scheduled'

export interface StoredAdVideo extends AdVideo {
  /** False: kept in the admin, off the Advertise page. */
  published: boolean
  savedAt: string
  savedBy: string
}

export interface StoredArticle extends Article {
  /** False: kept in the admin, off the site. */
  published: boolean
  /** "scheduled": off the site until its date and time, then out by itself (the head's review, R4); "skipped": an hourly filler that stayed out. */
  schedule?: Schedule | null
  /** An hourly filler: a scheduled story that stays out when another story went out in the hour before its time. */
  filler?: boolean
  /** When it was last saved in the admin, and by whom (an admin username). */
  savedAt: string
  savedBy: string
}

/** A show as the admin keeps it: the site's programme without its past episodes, which stay as they are. */
export interface StoredProgram extends Omit<Program, 'episodes'> {
  /** When it was last saved in the admin, and by whom (an admin username). */
  savedAt: string
  savedBy: string
}

export interface AdminStore {
  /** Stories written in the admin, and admin copies of built-in stories that were changed, by _id. */
  articles: Record<string, StoredArticle>
  /** Built-in stories deleted in the admin, by _id. */
  deleted: string[]
  /** The Facebook live address set in the admin, if any. */
  live: { facebookUrl: string; facebookTitle: string } | null
  /** The YouTube live set in the admin, if any: a video's address (https://www.youtube.com/watch?v=…). */
  youtube: { url: string; title: string } | null
  /**
   * The seasonal greeting video (an upload, or a Facebook or YouTube address), whether the home page
   * shows it, and from when until when (ISO instants; null: no start, no end).
   */
  seasonal: { url: string; title: string; on: boolean; startsAt: string | null; endsAt: string | null } | null
  /** Advertisers' videos for the Advertise page, in the order they are shown. */
  ads: StoredAdVideo[]
  /** Shows added in the admin, and admin copies of built-in shows that were changed, by _id. */
  programs: Record<string, StoredProgram>
  /** Built-in shows deleted in the admin, by _id. */
  deletedPrograms: string[]
  /** The slug of the show the home page features (the head's review, R9); null for none. Not set: as built in. */
  featuredProgram?: string | null
}

export const emptyStore = (): AdminStore => ({ articles: {}, deleted: [], live: null, youtube: null, seasonal: null, ads: [], programs: {}, deletedPrograms: [] })

export function dataDir(): string {
  return process.env.ADMIN_DATA_DIR?.trim() || path.join(process.cwd(), '.data')
}

const storeFile = () => path.join(dataDir(), 'admin.json')
export const uploadsDir = () => path.join(dataDir(), 'uploads')

/** What Netlify tells its functions about Blobs (base64 JSON), or null away from Netlify. */
function blobsContext(): { uncachedEdgeURL?: string } | null {
  const raw = (globalThis as { netlifyBlobsContext?: string }).netlifyBlobsContext || process.env.NETLIFY_BLOBS_CONTEXT
  if (!raw) return null
  try {
    return JSON.parse(Buffer.from(raw, 'base64').toString('utf8')) as { uncachedEdgeURL?: string }
  } catch {
    return {}
  }
}

/** True on Netlify: the admin saves to Netlify Blobs. ADMIN_DATA_DIR, when set, means files. */
export function usingNetlifyBlobs(): boolean {
  return !process.env.ADMIN_DATA_DIR?.trim() && blobsContext() !== null
}

// "strong": a read just after a save sees it (the default may lag up to a minute).
const blobs = (name: 'admin' | 'uploads') =>
  getStore({ name: `rbac-${name}`, ...(blobsContext()?.uncachedEdgeURL ? { consistency: 'strong' as const } : {}) })

/** The saved changes; none when nothing was saved yet. Throws when they cannot be read or are not valid JSON. */
export async function readAdminStore(): Promise<AdminStore> {
  let saved: Partial<AdminStore>
  if (usingNetlifyBlobs()) {
    saved = ((await blobs('admin').get('admin.json', { type: 'json' })) as Partial<AdminStore> | null) ?? {}
  } else {
    try {
      saved = JSON.parse(await readFile(storeFile(), 'utf8')) as Partial<AdminStore>
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyStore()
      throw error
    }
  }
  return {
    articles: saved.articles ?? {},
    deleted: saved.deleted ?? [],
    live: saved.live ?? null,
    youtube: saved.youtube ?? null,
    // Saved before the video had dates: none, so on from the moment it is switched on.
    seasonal: saved.seasonal ? { ...saved.seasonal, startsAt: saved.seasonal.startsAt ?? null, endsAt: saved.seasonal.endsAt ?? null } : null,
    ads: saved.ads ?? [],
    programs: saved.programs ?? {},
    deletedPrograms: saved.deletedPrograms ?? [],
    ...(saved.featuredProgram !== undefined ? { featuredProgram: saved.featuredProgram } : {}),
  }
}

// Saves one after another, so two at once cannot lose either's change.
let queue: Promise<unknown> = Promise.resolve()

/** Reads the store, applies `change`, and writes it back whole (a new file renamed over the old one). */
export function updateAdminStore(change: (store: AdminStore) => void): Promise<AdminStore> {
  const run = queue.then(async () => {
    const store = await readAdminStore()
    change(store)
    if (usingNetlifyBlobs()) {
      await blobs('admin').setJSON('admin.json', store)
      return store
    }
    await mkdir(dataDir(), { recursive: true })
    const file = storeFile()
    const temporary = `${file}.${process.pid}.tmp`
    await writeFile(temporary, `${JSON.stringify(store, null, 2)}\n`, 'utf8')
    await rename(temporary, file)
    return store
  })
  queue = run.catch(() => undefined)
  return run
}

/** True for the errors of a disk the site cannot write to (on a host without Netlify Blobs: its folder cannot even be made). */
export function isReadOnlyError(error: unknown): boolean {
  const { code, syscall } = (error as NodeJS.ErrnoException | null) ?? {}
  return code === 'EROFS' || code === 'EACCES' || code === 'EPERM' || (code === 'ENOENT' && syscall === 'mkdir')
}

/** Removes the admin's own fields, so they never reach the site's pages or its API. */
export function toArticle(stored: StoredArticle): Article {
  const { published: _published, schedule: _schedule, filler: _filler, savedAt: _savedAt, savedBy: _savedBy, ...article } = stored
  return article
}

/** Where a story in the admin's list comes from. */
export type StoryOrigin = 'built-in' | 'changed' | 'new'

export interface AdminStory {
  article: Article
  origin: StoryOrigin
  published: boolean
  /** See StoredArticle. */
  schedule: Schedule | null
  filler: boolean
  savedAt: string | null
  savedBy: string | null
}

/** Whether a saved story is on the site, and where it stands in the schedule (stories saved before R4 have neither). */
const scheduleOf = (stored: StoredArticle): Pick<AdminStory, 'published' | 'schedule' | 'filler'> => ({
  published: stored.published,
  schedule: stored.published ? null : (stored.schedule ?? null),
  filler: Boolean(stored.filler),
})

/** Every story the admin manages, hidden ones included, in no particular order. */
export function adminStories(builtIn: Article[], store: AdminStore): AdminStory[] {
  const deleted = new Set(store.deleted)
  const builtInIds = new Set(builtIn.map((a) => a._id))
  const stories: AdminStory[] = []
  for (const article of builtIn) {
    if (deleted.has(article._id)) continue
    const stored = store.articles[article._id]
    stories.push(
      stored
        ? { article: toArticle(stored), origin: 'changed', ...scheduleOf(stored), savedAt: stored.savedAt, savedBy: stored.savedBy }
        : { article, origin: 'built-in', published: true, schedule: null, filler: false, savedAt: null, savedBy: null },
    )
  }
  for (const stored of Object.values(store.articles)) {
    if (builtInIds.has(stored._id) || deleted.has(stored._id)) continue
    stories.push({ article: toArticle(stored), origin: 'new', ...scheduleOf(stored), savedAt: stored.savedAt, savedBy: stored.savedBy })
  }
  return stories
}

/** A show the admin manages; when it was last saved there, and by whom (null for one never saved in the admin). */
export interface AdminProgram {
  program: Program
  savedAt: string | null
  savedBy: string | null
}

/** Removes the admin's own fields from a saved show and gives it its past episodes. */
export function toProgram(stored: StoredProgram, episodes: Program['episodes']): Program {
  const { savedAt: _savedAt, savedBy: _savedBy, ...program } = stored
  return { ...program, episodes }
}

/** Every show: the built-in ones with the admin's changes (their episodes kept), without deleted ones, then those added in the admin. */
export function adminPrograms(builtIn: Program[], store: AdminStore): AdminProgram[] {
  const deleted = new Set(store.deletedPrograms)
  const builtInIds = new Set(builtIn.map((p) => p._id))
  const programs: AdminProgram[] = []
  for (const program of builtIn) {
    if (deleted.has(program._id)) continue
    const stored = store.programs[program._id]
    programs.push(stored ? { program: toProgram(stored, program.episodes), savedAt: stored.savedAt, savedBy: stored.savedBy } : { program, savedAt: null, savedBy: null })
  }
  for (const stored of Object.values(store.programs)) {
    if (builtInIds.has(stored._id) || deleted.has(stored._id)) continue
    programs.push({ program: toProgram(stored, []), savedAt: stored.savedAt, savedBy: stored.savedBy })
  }
  return programs
}

/** The shows the site shows: the built-in ones with the admin's changes, without deleted ones, then those added in the admin. */
export function sitePrograms(builtIn: Program[], store: AdminStore): Program[] {
  return adminPrograms(builtIn, store).map((entry) => entry.program)
}

/** The advertisers' videos the Advertise page shows, in order, without the admin's own fields. */
export function siteAdVideos(store: AdminStore): AdVideo[] {
  return store.ads.filter((ad) => ad.published).map(({ published: _published, savedAt: _savedAt, savedBy: _savedBy, ...ad }) => ad)
}

const SAFE_NAME = /^[a-z0-9-]+\.[a-z0-9]+$/

/** Keeps an uploaded picture or video under `name` (see uploadName in ./uploads). */
export async function saveUpload(name: string, data: Uint8Array<ArrayBuffer>): Promise<void> {
  if (!SAFE_NAME.test(name)) throw new Error(`Not an upload's name: ${name}`)
  if (usingNetlifyBlobs()) {
    await blobs('uploads').set(name, new Blob([data]))
    return
  }
  await mkdir(uploadsDir(), { recursive: true })
  await writeFile(path.join(uploadsDir(), name), data)
}

/** An upload's bytes, from Netlify Blobs; null when there is none. (Files are read by the /uploads route as a stream.) */
export async function readUploadBlob(name: string): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!SAFE_NAME.test(name)) return null
  const data = await blobs('uploads').get(name, { type: 'arrayBuffer' })
  return data ? new Uint8Array(data) : null
}

/** An upload's bytes, from wherever this store keeps it; null when there is none. */
export async function readUpload(name: string): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!SAFE_NAME.test(name)) return null
  if (usingNetlifyBlobs()) return readUploadBlob(name)
  try {
    return new Uint8Array(await readFile(path.join(uploadsDir(), name)))
  } catch {
    return null
  }
}

/** When what was saved here was copied into the Supabase project, and by whom. */
export interface ImportMarker {
  at: string
  by: string
}

const markerFile = () => path.join(dataDir(), 'imported.json')

/** Null until what was saved here has been copied into the Supabase project (see ./data.ts). */
export async function readImportMarker(): Promise<ImportMarker | null> {
  if (usingNetlifyBlobs()) return ((await blobs('admin').get('imported.json', { type: 'json' })) as ImportMarker | null) ?? null
  try {
    return JSON.parse(await readFile(markerFile(), 'utf8')) as ImportMarker
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

export async function writeImportMarker(marker: ImportMarker): Promise<void> {
  if (usingNetlifyBlobs()) {
    await blobs('admin').setJSON('imported.json', marker)
    return
  }
  await mkdir(dataDir(), { recursive: true })
  await writeFile(markerFile(), `${JSON.stringify(marker, null, 2)}\n`, 'utf8')
}

/** Whether an upload is kept under `name`. */
export async function uploadExists(name: string): Promise<boolean> {
  if (!SAFE_NAME.test(name)) return false
  if (usingNetlifyBlobs()) return (await blobs('uploads').getMetadata(name)) !== null
  return stat(path.join(uploadsDir(), name)).then(
    () => true,
    () => false,
  )
}

/** Deletes an upload that is no longer used, by its name (see uploadName in ./uploads). Null, or a file already gone, is left alone. */
export async function removeUpload(name: string | null): Promise<void> {
  if (!name || !SAFE_NAME.test(name)) return
  if (usingNetlifyBlobs()) {
    await blobs('uploads').delete(name)
    return
  }
  await rm(path.join(uploadsDir(), name), { force: true })
}

/** The stories the site shows: the built-in ones with the admin's changes, without hidden or deleted ones. */
export function siteArticles(builtIn: Article[], store: AdminStore): Article[] {
  return adminStories(builtIn, store)
    .filter((story) => story.published)
    .map((story) => story.article)
}
