#!/usr/bin/env node
/**
 * Copies the site's built-in content into its Supabase project, so the database starts with
 * everything the site shows today: the official site's 75 posts, the newsroom author, the radio
 * programmes and their episodes, the live settings, the site settings and the admin's accounts.
 * The tables come from supabase/migrations.
 *
 * Usage, from the project folder (Node 23.6 or later: it loads the TypeScript source):
 *   node scripts/supabase-import.mjs            fills the tables that are still empty
 *   node scripts/supabase-import.mjs --replace  writes every built-in row again, over what is there
 *
 * SUPABASE_URL and SUPABASE_SECRET_KEY are read from .env.local when they are not set. A table that
 * already has rows is left as it is, so running it again never undoes the newsroom's work: --replace
 * puts every built-in story back as it came with the site, even one deleted or changed since.
 * Admin accounts are only added, never changed (npm run admin:user changes one).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const readSeed = (root, name) => JSON.parse(fs.readFileSync(path.join(root, 'src', 'content', 'seed', name), 'utf8'))

/** Every row to import, table by table, in the order the tables refer to each other. */
export async function buildRows(root = ROOT) {
  const { authorToRow, siteToRow } = await import(pathToFileURL(path.join(root, 'src', 'lib', 'supabase', 'rows.ts')).href)
  const { ADMIN_USERS } = await import(pathToFileURL(path.join(root, 'src', 'lib', 'admin', 'users.ts')).href)
  const articles = readSeed(root, 'articles.json')
  const programs = readSeed(root, 'programs.json')
  const live = readSeed(root, 'live.json')

  return {
    authors: readSeed(root, 'authors.json').map(authorToRow),
    tags: readSeed(root, 'tags.json').map(({ slug, name }) => ({ slug, name })),
    articles: articles.map((a) => {
      if (!a.publishedAt) throw new Error(`${a._id} has no publishedAt: only the official content (src/content/seed) is imported, never the demo set.`)
      return {
        id: a._id,
        section: a.section,
        slug: a.slug,
        title: a.title,
        kicker: a.kicker,
        dek: a.dek,
        hero_image: a.heroImage,
        author_slug: a.author,
        tags: a.tags,
        published_at: a.publishedAt,
        updated_at: null,
        date_only: Boolean(a.dateOnly),
        type: a.type === 'liveblog' ? 'liveblog' : 'standard',
        breaking: a.breaking,
        top5: a.top5,
        featured: a.featured,
        documentary: a.documentary,
        source_url: a.sourceUrl || null,
        video_seconds: a.videoSeconds || null,
        body: a.body,
        live_updates: null,
        published: true,
        origin: 'built-in',
        saved_at: null,
        saved_by: null,
      }
    }),
    programs: programs.map((p, position) => ({
      id: p._id,
      slug: p.slug,
      title: p.title,
      host_slug: p.host || null,
      host_name: p.hostName || null,
      cover_art: p.coverArt,
      description: p.description,
      schedule: p.schedule,
      stream_url: p.streamUrl ?? '',
      position,
    })),
    episodes: programs.flatMap((p) =>
      p.episodes.map((e, position) => ({
        program_id: p._id,
        key: e._key,
        title: e.title,
        date: e.date,
        video_id: e.videoId ?? null,
        audio_url: e.audioUrl ?? null,
        duration: e.duration ?? null,
        description: e.description ?? null,
        position,
      })),
    ),
    live_settings: [
      {
        id: 1,
        youtube_channel_url: live.youtubeUrl ?? '',
        youtube_channel_id: live.youtubeChannelId ?? '',
        title: live.title || 'RBAC News Live',
        next_program_slug: live.nextProgram ?? null,
        last_stream_url: live.lastStreamUrl ?? null,
      },
    ],
    site_settings: [{ id: 1, ...siteToRow(readSeed(root, 'site.json')) }],
    admin_users: ADMIN_USERS.map((u) => ({ username: u.username.toLowerCase(), name: u.name, password_hash: u.passwordHash })),
  }
}

/** The key that tells two rows of a table apart, for upserts. */
const KEYS = {
  authors: 'slug',
  tags: 'slug',
  articles: 'id',
  programs: 'id',
  episodes: 'program_id,key',
  live_settings: 'id',
  site_settings: 'id',
  admin_users: 'username',
}

function loadEnv() {
  for (const name of ['.env.local', '.env']) {
    const file = path.join(ROOT, name)
    if (fs.existsSync(file)) process.loadEnvFile(file)
  }
}

async function main() {
  loadEnv()
  const url = process.env.SUPABASE_URL?.trim()
  const key = process.env.SUPABASE_SECRET_KEY?.trim()
  if (!url || !key) {
    console.error('Set SUPABASE_URL and SUPABASE_SECRET_KEY (in .env.local) first: see README.md, "Database: Supabase".')
    process.exit(1)
  }
  const replace = process.argv.includes('--replace')
  const { createClient } = await import('@supabase/supabase-js')
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const rows = await buildRows()

  for (const [table, list] of Object.entries(rows)) {
    const { count, error: countError } = await db.from(table).select('*', { count: 'exact', head: true })
    if (countError) throw new Error(`${table}: ${countError.message}`)
    // Accounts are added one by one (none is ever overwritten); other tables only when empty, or with --replace.
    if (table !== 'admin_users' && count > 0 && !replace) {
      console.log(`kept      ${table}: ${count} row${count === 1 ? '' : 's'} already (--replace writes the built-in ones again)`)
      continue
    }
    if (list.length === 0) {
      console.log(`nothing   ${table}`)
      continue
    }
    const { error } = await db.from(table).upsert(list, { onConflict: KEYS[table], ignoreDuplicates: table === 'admin_users' })
    if (error) throw new Error(`${table}: ${error.message}`)
    const { count: after } = await db.from(table).select('*', { count: 'exact', head: true })
    console.log(`imported  ${table}: ${list.length} built-in row${list.length === 1 ? '' : 's'}, ${after} in the table`)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  })
}
