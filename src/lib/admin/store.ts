/**
 * What the newsroom changes in the admin: a stand-in for the database (Supabase) until it is
 * connected. It is a JSON file, .data/admin.json, on the computer that runs the site, with the
 * uploaded pictures beside it in .data/uploads (ADMIN_DATA_DIR moves the folder). The site shows
 * the built-in stories with these changes laid over them.
 *
 * A host with a read-only disk, such as Netlify, cannot save: the admin says so, and the site
 * shows the built-in content.
 *
 * Node's fs and path only, so the tests can load this file as it is (tests/admin.test.mjs).
 */
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { AdVideo, Article } from '../content/types'

export interface StoredAdVideo extends AdVideo {
  /** False: kept in the admin, off the Advertise page. */
  published: boolean
  savedAt: string
  savedBy: string
}

export interface StoredArticle extends Article {
  /** False: kept in the admin, off the site. */
  published: boolean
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
  /** Advertisers' videos for the Advertise page, in the order they are shown. */
  ads: StoredAdVideo[]
}

export const emptyStore = (): AdminStore => ({ articles: {}, deleted: [], live: null, youtube: null, ads: [] })

export function dataDir(): string {
  return process.env.ADMIN_DATA_DIR?.trim() || path.join(process.cwd(), '.data')
}

const storeFile = () => path.join(dataDir(), 'admin.json')
export const uploadsDir = () => path.join(dataDir(), 'uploads')

/** The saved changes; none when nothing was saved yet. Throws when the file cannot be read or is not valid JSON. */
export async function readAdminStore(): Promise<AdminStore> {
  let text: string
  try {
    text = await readFile(storeFile(), 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyStore()
    throw error
  }
  const saved = JSON.parse(text) as Partial<AdminStore>
  return { articles: saved.articles ?? {}, deleted: saved.deleted ?? [], live: saved.live ?? null, youtube: saved.youtube ?? null, ads: saved.ads ?? [] }
}

// Saves one after another, so two at once cannot lose either's change.
let queue: Promise<unknown> = Promise.resolve()

/** Reads the store, applies `change`, and writes it back whole (a new file renamed over the old one). */
export function updateAdminStore(change: (store: AdminStore) => void): Promise<AdminStore> {
  const run = queue.then(async () => {
    const store = await readAdminStore()
    change(store)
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

/** True for the errors of a disk the site cannot write to. */
export function isReadOnlyError(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | null)?.code
  return code === 'EROFS' || code === 'EACCES' || code === 'EPERM'
}

/** Removes the admin's own fields, so they never reach the site's pages or its API. */
export function toArticle(stored: StoredArticle): Article {
  const { published: _published, savedAt: _savedAt, savedBy: _savedBy, ...article } = stored
  return article
}

/** Where a story in the admin's list comes from. */
export type StoryOrigin = 'built-in' | 'changed' | 'new'

export interface AdminStory {
  article: Article
  origin: StoryOrigin
  published: boolean
  savedAt: string | null
  savedBy: string | null
}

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
        ? { article: toArticle(stored), origin: 'changed', published: stored.published, savedAt: stored.savedAt, savedBy: stored.savedBy }
        : { article, origin: 'built-in', published: true, savedAt: null, savedBy: null },
    )
  }
  for (const stored of Object.values(store.articles)) {
    if (builtInIds.has(stored._id) || deleted.has(stored._id)) continue
    stories.push({ article: toArticle(stored), origin: 'new', published: stored.published, savedAt: stored.savedAt, savedBy: stored.savedBy })
  }
  return stories
}

/** The advertisers' videos the Advertise page shows, in order, without the admin's own fields. */
export function siteAdVideos(store: AdminStore): AdVideo[] {
  return store.ads.filter((ad) => ad.published).map(({ published: _published, savedAt: _savedAt, savedBy: _savedBy, ...ad }) => ad)
}

/** Deletes an upload that is no longer used, by its name (see uploadName in ./uploads). Null, or a file already gone, is left alone. */
export async function removeUpload(name: string | null): Promise<void> {
  if (!name || !/^[a-z0-9-]+\.[a-z0-9]+$/.test(name)) return
  await rm(path.join(uploadsDir(), name), { force: true })
}

/** The stories the site shows: the built-in ones with the admin's changes, without hidden or deleted ones. */
export function siteArticles(builtIn: Article[], store: AdminStore): Article[] {
  return adminStories(builtIn, store)
    .filter((story) => story.published)
    .map((story) => story.article)
}
