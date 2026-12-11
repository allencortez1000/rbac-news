/**
 * The site's Supabase project: its database (supabase/migrations) and the storage of the admin's
 * uploads (the bucket "uploads"). Server only: the secret key passes row level security, so it
 * must never reach a browser, and no client component imports this file.
 *
 * SUPABASE_URL and SUPABASE_SECRET_KEY turn it on. Without them the site runs on its built-in
 * content and the admin saves to .data (or Netlify Blobs), as before (src/lib/admin/store.ts).
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export const UPLOADS_BUCKET = 'uploads'
/** The largest file the bucket takes (supabase/migrations): Supabase's limit on the Free plan. */
export const SUPABASE_UPLOAD_MAX_BYTES = 50 * 1024 * 1024
/** The site's reads are kept in Next.js's data cache under this tag for five minutes; a save in the admin refreshes them at once. */
export const SUPABASE_CACHE_TAG = 'supabase'

const projectUrl = () => process.env.SUPABASE_URL?.trim().replace(/\/+$/, '') ?? ''
const secretKey = () => process.env.SUPABASE_SECRET_KEY?.trim() ?? ''

export function usingSupabase(): boolean {
  return Boolean(projectUrl() && secretKey())
}

const clients = new Map<string, SupabaseClient>()

/**
 * "fresh": reads and writes as the database has them now (the admin, the forms).
 * "cached": reads for the site's pages, kept for five minutes or until the admin saves, so that
 * busy pages and the live checks every open page makes do not each ask the database.
 */
export function supabase(mode: 'fresh' | 'cached' = 'fresh'): SupabaseClient {
  if (!usingSupabase()) throw new Error('Supabase is not set up: SUPABASE_URL and SUPABASE_SECRET_KEY are empty.')
  const id = `${mode} ${projectUrl()}`
  let client = clients.get(id)
  if (!client) {
    client = createClient(projectUrl(), secretKey(), {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        fetch: (input, init) => {
          const read = !init?.method || init.method === 'GET' || init.method === 'HEAD'
          return fetch(input, mode === 'cached' && read ? { ...init, next: { revalidate: 300, tags: [SUPABASE_CACHE_TAG] } } : { ...init, cache: 'no-store' })
        },
      },
    })
    clients.set(id, client)
  }
  return client
}

/** The address an upload is served from by Supabase's storage, for the browser. */
export function publicUploadUrl(name: string): string {
  return `${projectUrl()}/storage/v1/object/public/${UPLOADS_BUCKET}/${encodeURIComponent(name)}`
}

/** Throws the database's error, with what was being done, or returns the data. */
export function must<T>(result: { data: T | null; error: { message: string } | null }, doing: string): T {
  if (result.error) throw new Error(`Supabase, ${doing}: ${result.error.message}`)
  return result.data as T
}

/** PostgREST answers at most 1000 rows at a time: every row, page by page. `page` asks for rows from…to. */
export async function allRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  doing: string,
): Promise<T[]> {
  const size = 1000
  const rows: T[] = []
  for (let from = 0; ; from += size) {
    const part = must(await page(from, from + size - 1), doing)
    rows.push(...part)
    if (part.length < size) return rows
  }
}
