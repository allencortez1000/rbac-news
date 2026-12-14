// Checks the site's Supabase layer without a database: every row the import script and the admin
// write fits the tables in supabase/migrations; a story, a programme, the site settings and an
// advertiser's video read back from their rows as the site has them in its built-in content;
// the storage takes the files the admin takes; and the site's own reads go through Next.js's data
// cache while the admin's and every write go to the database each time.
//
// Usage: node tests/supabase.test.mjs   (Node 23.6 or later: it loads the TypeScript source)
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const rows = await import('../src/lib/supabase/rows.ts')
const server = await import('../src/lib/supabase/server.ts')
const { PICTURE_TYPES, VIDEO_TYPES } = await import('../src/lib/admin/uploads.ts')
const { buildRows } = await import('../scripts/supabase-import.mjs')

const seed = async (name) => JSON.parse(await readFile(path.join(ROOT, 'src', 'content', 'seed', name), 'utf8'))
const migrations = path.join(ROOT, 'supabase', 'migrations')
const sql = (await Promise.all((await readdir(migrations)).filter((f) => f.endsWith('.sql')).sort().map((f) => readFile(path.join(migrations, f), 'utf8')))).join('\n')

/** The columns of each table the migrations make: whether each must be given, and whether it may be null. */
const tables = new Map()
for (const [, table, body] of sql.matchAll(/create table public\.(\w+) \(\n([\s\S]*?)\n\);/g)) {
  const columns = new Map()
  for (const line of body.split('\n')) {
    const column = line.match(/^  ([a-z_][a-z0-9_]*) ([a-z]+(?:\[\])?)\b(.*)$/)
    if (!column || ['primary', 'unique', 'check', 'constraint', 'foreign'].includes(column[1])) continue
    const rest = column[3]
    const notNull = /\bnot null\b|\bprimary key\b/.test(rest)
    columns.set(column[1], { notNull, required: notNull && !/\bdefault\b/.test(rest) })
  }
  tables.set(table, columns)
}
// …and the columns later migrations add to them.
for (const [, table, name, rest] of sql.matchAll(/alter table public\.(\w+) add column if not exists ([a-z_][a-z0-9_]*) [a-z]+(?:\[\])?\b([^;]*);/g)) {
  const notNull = /\bnot null\b/.test(rest)
  tables.get(table).set(name, { notNull, required: notNull && !/\bdefault\b/.test(rest) })
}

/** Fails unless every row fits the table: known columns only, every required one given, no null where none may be. */
function fitsTable(table, list) {
  const columns = tables.get(table)
  assert.ok(columns, `the migrations make no table ${table}`)
  for (const row of list) {
    for (const [name, value] of Object.entries(row)) {
      assert.ok(columns.has(name), `${table} has no column ${name}`)
      if (columns.get(name).notNull) assert.ok(value !== null && value !== undefined, `${table}.${name} may not be null`)
    }
    for (const [name, column] of columns) if (column.required) assert.ok(name in row, `${table}.${name} must be given`)
  }
}

let passed = 0
const check = async (name, run) => {
  await run()
  passed++
  console.log(`ok   ${name}`)
}

const built = await buildRows(ROOT)
const authorSummaries = new Map(built.authors.map((a) => [a.slug, rows.authorSummary(a)]))
const lookups = { authors: authorSummaries, tags: new Map(built.tags.map((t) => [t.slug, t])), readingMinutes: (body) => body.length }

await check('the migrations make every table the site uses, each with row level security on and nothing for the public roles', () => {
  assert.deepEqual(
    [...tables.keys()].sort(),
    ['ad_videos', 'admin_users', 'articles', 'authors', 'episodes', 'inquiries', 'live_settings', 'programs', 'site_settings', 'subscribers', 'tags'],
  )
  assert.match(sql, /enable row level security/)
  assert.match(sql, /revoke all on table public\.%I from anon, authenticated/)
  assert.doesNotMatch(sql, /create policy/i, 'no policy: only the secret key reads and writes')
})

await check('every row the import script makes fits its table, and all the built-in content is there', async () => {
  for (const [table, list] of Object.entries(built)) fitsTable(table, list)
  assert.equal(built.articles.length, (await seed('articles.json')).length)
  assert.equal(built.authors.length, (await seed('authors.json')).length)
  assert.equal(built.programs.length, (await seed('programs.json')).length)
  assert.equal(built.episodes.length, (await seed('programs.json')).reduce((n, p) => n + p.episodes.length, 0))
  assert.equal(built.site_settings.length, 1)
  assert.equal(built.live_settings.length, 1)
  assert.ok(built.admin_users.length > 0)
  for (const user of built.admin_users) {
    assert.equal(user.username, user.username.toLowerCase())
    assert.match(user.password_hash, /^scrypt:/)
  }
  const keys = new Set(built.articles.map((a) => `${a.section}/${a.slug}`))
  assert.equal(keys.size, built.articles.length, 'a section never has two stories with the same slug')
  for (const a of built.articles) {
    assert.match(a.slug, /^[a-z0-9-]+$/)
    assert.ok(['news', 'entertainment', 'sports'].includes(a.section))
    assert.ok(authorSummaries.has(a.author_slug), `${a.id}: its author is imported too`)
  }
})

await check('a built-in story reads back from its row as the site has it, and its row from it', async () => {
  const json = new Map((await seed('articles.json')).map((a) => [a._id, a]))
  for (const row of built.articles) {
    const article = rows.rowToArticle(row, lookups)
    const a = json.get(article._id)
    for (const field of ['_id', 'title', 'slug', 'section', 'kicker', 'dek', 'type', 'breaking', 'top5', 'featured', 'documentary']) assert.equal(article[field], a[field], `${a._id}.${field}`)
    assert.deepEqual(article.heroImage, a.heroImage)
    assert.deepEqual(article.body, a.body)
    assert.equal(article.author.slug, a.author)
    assert.deepEqual(article.tags.map((t) => t.slug), a.tags)
    assert.equal(Date.parse(article.publishedAt), Date.parse(a.publishedAt))
    assert.match(article.publishedAt, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/)
    assert.equal(article.dateOnly, a.dateOnly ? true : undefined)
    assert.equal(article.sourceUrl, a.sourceUrl || undefined)
    assert.equal(article.videoSeconds, a.videoSeconds || undefined)
    assert.equal(article.readTime, a.body.length)
    // The admin saves a story with articleToRow: the same row.
    assert.deepEqual(rows.articleToRow(article, { published: row.published, origin: row.origin, savedAt: row.saved_at, savedBy: row.saved_by }), {
      ...row,
      // The import leaves her order and the schedule alone; the admin's save writes them, empty for a built-in story.
      top5_rank: null,
      schedule: null,
      filler: false,
      published_at: article.publishedAt,
    })
  }
})

await check('a story saved in the admin fits the table, live updates and the time of its correction included', () => {
  const article = {
    ...rows.rowToArticle(built.articles[0], lookups),
    _id: 'admin-test',
    updatedAt: '2026-12-11T07:00:00.000Z',
    type: 'liveblog',
    liveUpdates: [{ _key: 'u1', time: '2026-12-11T07:00:00.000Z', title: 'First', body: [], pinned: false }],
  }
  const row = rows.articleToRow(article, { published: false, origin: 'admin', savedAt: '2026-12-11T07:01:00+00:00', savedBy: 'rbacadmin' })
  fitsTable('articles', [row])
  const back = rows.rowToArticle(row, lookups)
  assert.equal(back.updatedAt, '2026-12-11T07:00:00.000Z')
  assert.deepEqual(back.liveUpdates, article.liveUpdates)
  assert.equal(back.type, 'liveblog')
  // Her place for it in "5 things today" goes to the table and back.
  const placed = rows.articleToRow({ ...article, top5: true, top5Rank: 2 }, { published: true, origin: 'admin', savedAt: '2026-12-11T07:01:00+00:00', savedBy: 'rbacadmin' })
  fitsTable('articles', [placed])
  assert.equal(placed.top5_rank, 2)
  assert.equal(rows.rowToArticle(placed, lookups).top5Rank, 2)
  assert.equal(row.top5_rank, null, 'no place: empty')
  assert.equal(back.top5Rank, undefined)
  // A scheduled story (an hourly filler here) goes to the table as such; once on the site it has no schedule.
  const scheduled = rows.articleToRow(article, { published: false, origin: 'admin', savedAt: '2026-12-11T07:01:00+00:00', savedBy: 'rbacadmin', schedule: 'scheduled', filler: true })
  fitsTable('articles', [scheduled])
  assert.equal(scheduled.schedule, 'scheduled')
  assert.equal(scheduled.filler, true)
  assert.equal(rows.articleToRow(article, { published: true, origin: 'admin', savedAt: null, savedBy: null, schedule: 'scheduled' }).schedule, null)
  assert.ok(!('schedule' in rows.rowToArticle(scheduled, lookups)) && !('filler' in rows.rowToArticle(scheduled, lookups)), 'the site’s story has no schedule')
  assert.equal(rows.rowToArticle({ ...row, author_slug: 'gone' }, lookups).author.name, 'RBAC News', 'an author no longer there: the newsroom')
})

await check('the admin’s list tells built-in, changed and new stories apart', () => {
  assert.equal(rows.storyOrigin({ origin: 'built-in', saved_at: null }), 'built-in')
  assert.equal(rows.storyOrigin({ origin: 'built-in', saved_at: '2026-12-11T07:00:00Z' }), 'changed')
  assert.equal(rows.storyOrigin({ origin: 'admin', saved_at: '2026-12-11T07:00:00Z' }), 'new')
})

await check('the database’s times read back in the site’s own form', () => {
  assert.equal(rows.iso('2026-12-11T06:01:18+00:00'), '2026-12-11T06:01:18.000Z')
  assert.equal(rows.iso('2026-12-11 14:01:18.5+08'), '2026-12-11T06:01:18.500Z')
  assert.equal(rows.iso(null), null)
})

await check('a programme reads back with its host and its episodes newest first', async () => {
  const json = await seed('programs.json')
  assert.deepEqual(built.programs.map((p) => p.position), json.map((_, i) => i), 'in the built-in order')
  for (const p of json) {
    const row = built.programs.find((r) => r.id === p._id)
    const program = rows.rowToProgram(row, built.episodes.filter((e) => e.program_id === p._id), authorSummaries)
    assert.equal(program.slug, p.slug)
    assert.deepEqual(program.coverArt, p.coverArt)
    assert.deepEqual(program.schedule, p.schedule)
    if (p.host) assert.equal(program.host?.slug, p.host)
    else if (p.hostName) assert.equal(program.host?.name, p.hostName)
    else assert.equal(program.host, null)
    const expected = [...p.episodes].sort((a, b) => b.date.localeCompare(a.date))
    assert.deepEqual(program.episodes.map((e) => e._key), expected.map((e) => e._key))
    for (const e of program.episodes) {
      const original = p.episodes.find((o) => o._key === e._key)
      assert.equal(e.videoId, original.videoId ?? undefined)
      assert.equal(e.audioUrl, original.audioUrl ?? null)
    }
  }
  const named = rows.rowToProgram({ ...built.programs[0], host_slug: null, host_name: 'Junard Acapulco & Sir Manny' }, [], authorSummaries)
  assert.deepEqual(named.host, { name: 'Junard Acapulco & Sir Manny', slug: '', role: 'Host', avatar: null, initials: 'JA' })
})

await check('a show saved in the admin fits its table and is the row it came from; a host with a profile stays linked to it', () => {
  for (const row of built.programs) {
    const { episodes: _episodes, ...show } = rows.rowToProgram(row, [], authorSummaries)
    const saved = rows.programToRow(show, row.position)
    fitsTable('programs', [saved])
    assert.deepEqual(saved, row, row.id)
  }
  const author = built.authors[0]
  const linked = rows.programToRow({ ...rows.rowToProgram({ ...built.programs[0], host_slug: author.slug, host_name: null }, [], authorSummaries), episodes: undefined }, 3)
  assert.equal(linked.host_slug, author.slug)
  assert.equal(linked.host_name, null)
  const renamed = rows.programToRow({ ...rows.rowToProgram(built.programs[0], [], authorSummaries), host: rows.namedHost('DJ Babes') }, 0)
  assert.equal(renamed.host_name, 'DJ Babes')
  assert.equal(renamed.host_slug, null)
  assert.equal(rows.programToRow({ ...rows.rowToProgram(built.programs[0], [], authorSummaries), host: null }, 0).host_name, null)
})

await check('the live settings read back as the built-in ones, and a YouTube live set in the admin puts the site live', async () => {
  const live = await seed('live.json')
  const row = { ...built.live_settings[0], facebook_url: null, facebook_title: null, youtube_url: null, youtube_title: null, updated_at: null, updated_by: null }
  assert.deepEqual(rows.rowToLiveStatus(row, null), { ...live, platform: null, seasonal: null, nextProgram: null })
  const onAir = rows.rowToLiveStatus({ ...row, youtube_url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', youtube_title: 'Morning news' }, null)
  assert.equal(onAir.isLive, true)
  assert.equal(onAir.platform, 'youtube')
  assert.equal(onAir.youtubeUrl, 'https://www.youtube.com/watch?v=aqz-KE-bpKQ')
  assert.equal(onAir.title, 'Morning news')
  // Facebook comes first, and the channel link stays the channel's.
  const both = rows.rowToLiveStatus({ ...row, facebook_url: 'https://www.facebook.com/rbacnews/videos/123/', facebook_title: 'Ratsada 24', youtube_url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' }, null)
  assert.equal(both.platform, 'facebook')
  assert.equal(both.title, 'Ratsada 24')
  assert.equal(both.youtubeUrl, row.youtube_channel_url)
  assert.deepEqual(rows.rowToAdminLive({ ...row, facebook_url: 'https://www.facebook.com/rbacnews/videos/123/', facebook_title: '' }), {
    live: { facebookUrl: 'https://www.facebook.com/rbacnews/videos/123/', facebookTitle: '' },
    youtube: null,
    seasonal: null,
  })
  assert.deepEqual(rows.rowToAdminLive(null), { live: null, youtube: null, seasonal: null })
})

await check('the seasonal video shows only while it is switched on, and its kind comes from its address', () => {
  const row = { ...built.live_settings[0], facebook_url: null, youtube_url: null }
  const saved = { ...row, seasonal_video_url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', seasonal_video_title: 'Merry Christmas', seasonal_video_on: false }
  fitsTable('live_settings', [saved])
  assert.equal(rows.rowToLiveStatus(saved, null).seasonal, null, 'off: not on the site')
  assert.deepEqual(rows.rowToAdminLive(saved).seasonal, { url: saved.seasonal_video_url, title: 'Merry Christmas', on: false, startsAt: null, endsAt: null }, 'off: still in the admin')
  assert.deepEqual(rows.rowToLiveStatus({ ...saved, seasonal_video_on: true }, null).seasonal, {
    kind: 'youtube',
    url: saved.seasonal_video_url,
    title: 'Merry Christmas',
    startsAt: null,
    endsAt: null,
    showing: true,
  })
  assert.equal(rows.seasonalKind('/uploads/videos/greeting.mp4'), 'file')
  assert.equal(rows.seasonalKind('https://example.supabase.co/storage/v1/object/public/media/videos/a.webm'), 'file')
  assert.equal(rows.seasonalKind('https://youtu.be/aqz-KE-bpKQ'), 'youtube')
  assert.equal(rows.seasonalKind('https://www.facebook.com/rbacnews/videos/123/'), 'facebook')
  assert.equal(rows.rowToLiveStatus({ ...saved, seasonal_video_url: null, seasonal_video_on: true }, null).seasonal, null, 'on with no video: nothing')
})

await check('the seasonal video shows only within its dates, from its start until its end, and the pages are given it with its dates until it is over', () => {
  const row = { ...built.live_settings[0], facebook_url: null, youtube_url: null }
  const dated = {
    ...row,
    seasonal_video_url: '/uploads/greeting.mp4',
    seasonal_video_title: 'Merry Christmas',
    seasonal_video_on: true,
    seasonal_video_starts_at: '2026-12-20T10:00:00+00:00',
    seasonal_video_ends_at: '2026-12-26T15:59:00+00:00',
  }
  fitsTable('live_settings', [dated])
  const at = (iso) => rows.rowToLiveStatus(dated, null, new Date(iso)).seasonal
  const greeting = { kind: 'file', url: '/uploads/greeting.mp4', title: 'Merry Christmas', startsAt: dated.seasonal_video_starts_at, endsAt: dated.seasonal_video_ends_at }
  // Before its start the pages have it with its dates, not shown, so that they start it on time themselves.
  assert.deepEqual(at('2026-12-01T00:00:00Z'), { ...greeting, showing: false }, 'weeks before its start')
  assert.deepEqual(at('2026-12-20T09:59:59Z'), { ...greeting, showing: false }, 'just before its start')
  assert.deepEqual(at('2026-12-20T10:00:00Z'), { ...greeting, showing: true }, 'from its start')
  assert.equal(at('2026-12-26T15:58:59Z')?.showing, true, 'up to its end')
  assert.equal(at('2026-12-26T15:59:00Z'), null, 'from its end on')
  assert.equal(rows.rowToLiveStatus({ ...dated, seasonal_video_starts_at: null }, null, new Date('2026-01-01T00:00:00Z')).seasonal?.showing, true, 'no start: at once')
  assert.equal(rows.rowToLiveStatus({ ...dated, seasonal_video_ends_at: null }, null, new Date('2030-01-01T00:00:00Z')).seasonal?.showing, true, 'no end: for as long as it is on')
  assert.equal(rows.rowToLiveStatus({ ...dated, seasonal_video_on: false }, null, new Date('2026-12-24T00:00:00Z')).seasonal, null, 'switched off: not within any dates')
  assert.equal(rows.rowToLiveStatus({ ...dated, seasonal_video_on: false }, null, new Date('2026-12-01T00:00:00Z')).seasonal, null, 'switched off: not given before its start either')
  // The rule the browser goes by too (seasonalClock.ts), at the edges.
  assert.equal(rows.seasonalWithin(greeting, new Date('2026-12-20T09:59:59.999Z')), false)
  assert.equal(rows.seasonalWithin(greeting, new Date('2026-12-20T10:00:00.000Z')), true)
  assert.equal(rows.seasonalWithin(greeting, new Date('2026-12-26T15:58:59.999Z')), true)
  assert.equal(rows.seasonalWithin(greeting, new Date('2026-12-26T15:59:00.000Z')), false)
  assert.deepEqual(
    rows.rowToAdminLive(dated).seasonal,
    { url: '/uploads/greeting.mp4', title: 'Merry Christmas', on: true, startsAt: dated.seasonal_video_starts_at, endsAt: dated.seasonal_video_ends_at },
    'the admin reads its dates back',
  )
  // Before the migration adds the columns, a row has no dates: no start and no end.
  const { seasonal_video_starts_at: _start, seasonal_video_ends_at: _end, ...older } = dated
  assert.deepEqual(rows.rowToAdminLive(older).seasonal, { url: '/uploads/greeting.mp4', title: 'Merry Christmas', on: true, startsAt: null, endsAt: null })
})

await check('the site settings read back exactly as the built-in ones', async () => {
  const site = await seed('site.json')
  assert.deepEqual(rows.rowToSite(built.site_settings[0]), site)
})

await check('an advertiser’s video fits its table and reads back as saved, the Advertise page without the admin’s fields', () => {
  const ad = {
    id: 'ad-0123456789ab',
    advertiser: 'Rabino Bakery',
    title: 'Pandesal all day',
    description: null,
    video: '/uploads/pandesal-1a2b3c4d.mp4',
    poster: '/uploads/rabino-bakery-poster-1a2b3c4d.jpg',
    published: true,
    savedAt: '2026-12-11T07:00:00.000Z',
    savedBy: 'rbacadmin',
  }
  const row = rows.adToRow(ad, -2)
  fitsTable('ad_videos', [row])
  assert.deepEqual(rows.rowToStoredAd({ ...row, saved_at: '2026-12-11T07:00:00+00:00' }), ad)
  assert.deepEqual(rows.rowToAdVideo(row), { id: ad.id, advertiser: ad.advertiser, title: ad.title, description: null, video: ad.video, poster: ad.poster })
})

await check('every minute, while a scheduled story is due, Supabase’s cron asks the site to put it out', async () => {
  const job = sql.match(/select cron\.schedule\(\s*'rbac-news-scheduled-stories',\s*'\* \* \* \* \*',\s*\$job\$([\s\S]*?)\$job\$\s*\);/)
  assert.ok(job, 'the migrations schedule the job, every minute')
  const command = job[1]
  assert.match(command, /net\.http_post\(url := 'https:\/\/rbac-news\.netlify\.app\/api\/scheduled'/, 'it calls the site’s route')
  assert.match(command, /where exists \(select 1 from public\.articles where schedule = 'scheduled' and not published and published_at <= now\(\)\)/, 'only while a story is due')
  assert.match(sql, /create extension if not exists pg_cron/)
  assert.match(sql, /create extension if not exists pg_net/)
  assert.match(sql, /delete from cron\.job_run_details where end_time < now\(\) - interval '7 days'/, 'its notes of each run are cleared')
  const route = await readFile(path.join(ROOT, 'src', 'app', 'api', 'scheduled', 'route.ts'), 'utf8')
  assert.match(route, /export async function POST\(/)
})

await check('the forms’ rows fit their tables', () => {
  fitsTable('subscribers', [{ email: 'reader@example.com', source: 'footer', created_at: '2026-12-11T07:00:00.000Z' }])
  fitsTable('inquiries', [
    { kind: 'advertise', name: 'Ana', company: '', email: 'ana@example.com', phone: '', budget: '', message: 'We would like to advertise.', created_at: '2026-12-11T07:00:00.000Z', status: 'new' },
  ])
})

await check('the storage takes the files the admin takes, as large as the admin allows', () => {
  const bucket = sql.match(/insert into storage\.buckets \(id, name, public, file_size_limit, allowed_mime_types\)\s*values \('(\w+)', '\w+', (true|false), (\d+), array\[([^\]]*)\]\)/)
  assert.ok(bucket, 'the migrations make the bucket')
  assert.equal(bucket[1], server.UPLOADS_BUCKET)
  assert.equal(bucket[2], 'true', 'public: pictures and videos are read straight from it')
  assert.equal(Number(bucket[3]), server.SUPABASE_UPLOAD_MAX_BYTES)
  assert.deepEqual(bucket[4].split(',').map((t) => t.trim().slice(1, -1)).sort(), [...Object.keys(PICTURE_TYPES), ...Object.keys(VIDEO_TYPES)].sort())
})

await check('Supabase is used only with its address and secret key, and an upload is read from the public bucket', () => {
  const saved = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SECRET_KEY }
  try {
    delete process.env.SUPABASE_URL
    delete process.env.SUPABASE_SECRET_KEY
    assert.equal(server.usingSupabase(), false)
    assert.throws(() => server.supabase(), /not set up/)
    process.env.SUPABASE_URL = 'https://example.supabase.co/'
    assert.equal(server.usingSupabase(), false, 'the address alone is not enough')
    process.env.SUPABASE_SECRET_KEY = 'sb_secret_test'
    assert.equal(server.usingSupabase(), true)
    assert.equal(server.publicUploadUrl('story-1a2b3c4d.jpg'), 'https://example.supabase.co/storage/v1/object/public/uploads/story-1a2b3c4d.jpg')
  } finally {
    for (const [name, value] of [['SUPABASE_URL', saved.url], ['SUPABASE_SECRET_KEY', saved.key]]) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
})

await check('the site’s reads are kept in the data cache under the tag the admin refreshes; the admin’s reads and all writes are not', async () => {
  const saved = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SECRET_KEY, fetch: globalThis.fetch }
  const asked = []
  globalThis.fetch = async (input, init = {}) => {
    asked.push({ url: String(input), method: init.method ?? 'GET', next: init.next, cache: init.cache })
    return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json', 'Content-Range': '0-0/0' } })
  }
  try {
    process.env.SUPABASE_URL = 'https://cache-test.supabase.co'
    process.env.SUPABASE_SECRET_KEY = 'sb_secret_test'
    await server.supabase('cached').from('articles').select('*')
    await server.supabase('fresh').from('articles').select('*')
    await server.supabase('cached').from('subscribers').insert({ email: 'reader@example.com' })
    assert.deepEqual(asked[0].next, { revalidate: 300, tags: [server.SUPABASE_CACHE_TAG] })
    assert.equal(asked[0].cache, undefined)
    assert.equal(asked[1].cache, 'no-store')
    assert.equal(asked[1].next, undefined)
    assert.equal(asked[2].method, 'POST')
    assert.equal(asked[2].cache, 'no-store', 'a write is never cached, whatever the client')
  } finally {
    globalThis.fetch = saved.fetch
    for (const [name, value] of [['SUPABASE_URL', saved.url], ['SUPABASE_SECRET_KEY', saved.key]]) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
})

await check('every row is read, a thousand at a time, and the database’s errors say what was being done', async () => {
  const all = Array.from({ length: 2345 }, (_, i) => i)
  const pages = []
  const got = await server.allRows(async (from, to) => {
    pages.push([from, to])
    return { data: all.slice(from, to + 1), error: null }
  }, 'reading numbers')
  assert.deepEqual(got, all)
  assert.deepEqual(pages, [[0, 999], [1000, 1999], [2000, 2999]])
  assert.deepEqual(await server.allRows(async () => ({ data: [], error: null }), 'reading nothing'), [])
  assert.throws(() => server.must({ data: null, error: { message: 'permission denied' } }, 'reading the stories'), /Supabase, reading the stories: permission denied/)
  assert.deepEqual(server.must({ data: [1], error: null }, 'x'), [1])
})

console.log(`\n${passed} Supabase checks passed.`)
