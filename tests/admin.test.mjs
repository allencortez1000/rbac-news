// Checks the admin's sign-in and what it saves, without a browser or a server: passwords are kept
// as hashes and only the right one matches; the sign-in cookie cannot be changed, made up or used
// after it expires; and the site shows the built-in stories with the admin's changes laid over
// them (edited, hidden, deleted and new stories), without the admin's own fields; a YouTube
// live set by hand is checked with YouTube first, against a stand-in for YouTube; and the
// advertisers' videos: only real MP4 and WebM files are kept, they are served in parts, and the
// Advertise page shows only those set to show, in the admin's order; and the admin's list of
// stories, shown a page at a time.
//
// Usage: node tests/admin.test.mjs   (Node 23.6 or later: it loads the TypeScript source)
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

const { hashPassword, verifyPassword, signSession, verifySession } = await import('../src/lib/admin/auth.ts')
const { ADMIN_USERS, findAdminUser } = await import('../src/lib/admin/users.ts')
const store = await import('../src/lib/admin/store.ts')

let passed = 0
const check = async (name, run) => {
  await run()
  passed++
  console.log(`ok   ${name}`)
}

await check('a password is kept as a hash, and only that password matches it', () => {
  const hash = hashPassword('correct horse')
  assert.match(hash, /^scrypt:[\w-]+:[\w-]+$/)
  assert.ok(!hash.includes('correct horse'))
  assert.notEqual(hashPassword('correct horse'), hash, 'each hash has its own salt')
  assert.equal(verifyPassword('correct horse', hash), true)
  assert.equal(verifyPassword('Correct horse', hash), false)
  assert.equal(verifyPassword('', hash), false)
  assert.equal(verifyPassword('correct horse', undefined), false)
  assert.equal(verifyPassword('correct horse', 'not-a-hash'), false)
})

await check('the accounts hold hashes, and a username is found whatever its case', () => {
  assert.ok(ADMIN_USERS.length > 0)
  for (const user of ADMIN_USERS) assert.match(user.passwordHash, /^scrypt:/)
  assert.equal(findAdminUser('rbacadmin')?.username, 'rbacadmin')
  assert.equal(findAdminUser('  RBACAdmin ')?.username, 'rbacadmin')
  assert.equal(findAdminUser('someone'), undefined)
})

await check('the sign-in cookie names its user until it expires, and cannot be changed or made up', () => {
  const now = Date.UTC(2026, 11, 9, 8)
  const token = signSession('rbacadmin', 'secret', 3600, now)
  assert.equal(verifySession(token, 'secret', now), 'rbacadmin')
  assert.equal(verifySession(token, 'secret', now + 3599_000), 'rbacadmin')
  assert.equal(verifySession(token, 'secret', now + 3600_000), null, 'expired')
  assert.equal(verifySession(token, 'other secret', now), null, 'signed with another secret')
  const [, signature] = token.split('.')
  const forged = Buffer.from(JSON.stringify({ u: 'someone', exp: Math.floor(now / 1000) + 3600 })).toString('base64url')
  assert.equal(verifySession(`${forged}.${signature}`, 'secret', now), null, 'changed user')
  for (const junk of [undefined, '', 'abc', 'a.b', `${token}.x`]) assert.equal(verifySession(junk, 'secret', now), null)
})

const article = (id, extra = {}) => ({
  _id: id,
  title: `Story ${id}`,
  slug: id,
  section: 'news',
  kicker: 'News',
  dek: '',
  heroImage: { url: '/brand/og-default.png', alt: '' },
  author: { name: 'RBAC News', slug: 'rbac-news', role: '', initials: 'RN', avatar: null },
  tags: [],
  publishedAt: '2026-12-01T00:00:00.000Z',
  readTime: 1,
  breaking: false,
  top5: false,
  featured: false,
  documentary: false,
  type: 'standard',
  body: [],
  ...extra,
})
const stored = (id, extra = {}) => ({ ...article(id, extra), published: true, savedAt: '2026-12-09T00:00:00.000Z', savedBy: 'rbacadmin', ...extra })

await check('the site shows the built-in stories with the admin’s changes, without hidden or deleted ones', () => {
  const builtIn = [article('a'), article('b'), article('c'), article('d')]
  const changes = {
    articles: {
      a: stored('a', { title: 'Story a, corrected' }),
      b: stored('b', { published: false }),
      n: stored('n', { title: 'Written in the admin' }),
      h: stored('h', { published: false }),
    },
    deleted: ['c'],
    live: null,
  }
  const site = store.siteArticles(builtIn, changes)
  assert.deepEqual(site.map((a) => a._id).sort(), ['a', 'd', 'n'])
  assert.equal(site.find((a) => a._id === 'a').title, 'Story a, corrected')
  for (const a of site) for (const field of ['published', 'savedAt', 'savedBy']) assert.ok(!(field in a), `${field} stays in the admin`)

  const admin = store.adminStories(builtIn, changes)
  const origin = Object.fromEntries(admin.map((s) => [s.article._id, `${s.origin}${s.published ? '' : ', hidden'}`]))
  assert.deepEqual(origin, { a: 'changed', b: 'changed, hidden', d: 'built-in', n: 'new', h: 'new, hidden' })
})

await check('saving keeps every change, also two at once, in .data/admin.json', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'rbac-admin-'))
  process.env.ADMIN_DATA_DIR = dir
  try {
    assert.deepEqual(await store.readAdminStore(), store.emptyStore(), 'nothing saved yet')
    await Promise.all([
      store.updateAdminStore((s) => {
        s.articles.x = stored('x')
      }),
      store.updateAdminStore((s) => {
        s.live = { facebookUrl: 'https://www.facebook.com/rbacnews/videos/1/', facebookTitle: '' }
      }),
      store.updateAdminStore((s) => {
        s.deleted.push('a')
      }),
      store.updateAdminStore((s) => {
        s.youtube = { url: 'https://www.youtube.com/watch?v=abc', title: 'Live' }
      }),
    ])
    const saved = await store.readAdminStore()
    assert.deepEqual(Object.keys(saved.articles), ['x'])
    assert.equal(saved.live.facebookUrl, 'https://www.facebook.com/rbacnews/videos/1/')
    assert.equal(saved.youtube.url, 'https://www.youtube.com/watch?v=abc')
    assert.deepEqual(saved.deleted, ['a'])
    assert.deepEqual(JSON.parse(await readFile(path.join(dir, 'admin.json'), 'utf8')), saved)
    await assert.rejects(store.updateAdminStore(() => {
      throw new Error('refused')
    }))
    await store.updateAdminStore((s) => {
      s.deleted.push('b')
    })
    assert.deepEqual((await store.readAdminStore()).deleted, ['a', 'b'], 'a failed save does not stop the next')
  } finally {
    delete process.env.ADMIN_DATA_DIR
    await rm(dir, { recursive: true, force: true })
  }
})

await check('a YouTube live set by hand: YouTube is asked first whether the video may be shown on other sites', async () => {
  const { checkYouTubeVideo, youtubeWatchUrl } = await import('../src/lib/youtube-live.ts')
  // A stand-in for YouTube's oEmbed address, which answers as YouTube does.
  const answers = { public1234: [200, { title: '  RBAC News Live: Balita  ', author_name: 'RBAC News' }], noembed1234: [401, 'Unauthorized'], missing1234: [400, 'Bad Request'], removed1234: [404, 'Not Found'], broken1234: [500, 'oops'] }
  const asked = []
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost')
    asked.push(url.pathname)
    const id = new URL(url.searchParams.get('url')).searchParams.get('v')
    const [status, body] = answers[id] ?? [404, 'Not Found']
    response.writeHead(status, { 'content-type': typeof body === 'string' ? 'text/plain' : 'application/json' })
    response.end(typeof body === 'string' ? body : JSON.stringify(body))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    assert.deepEqual(await checkYouTubeVideo('public1234', base), { ok: true, title: 'RBAC News Live: Balita' })
    assert.deepEqual(await checkYouTubeVideo('noembed1234', base), { ok: false, problem: 'not-embeddable' })
    assert.deepEqual(await checkYouTubeVideo('missing1234', base), { ok: false, problem: 'not-found' })
    assert.deepEqual(await checkYouTubeVideo('removed1234', base), { ok: false, problem: 'not-found' })
    assert.deepEqual(await checkYouTubeVideo('broken1234', base), { ok: null }, 'YouTube failing is not the video’s fault')
    assert.ok(asked.every((p) => p === '/oembed'))
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
  assert.deepEqual(await checkYouTubeVideo('x', 'http://127.0.0.1:9'), { ok: null }, 'YouTube out of reach')
  assert.equal(youtubeWatchUrl('abc_DEF-123'), 'https://www.youtube.com/watch?v=abc_DEF-123')
})

await check('an advertiser’s video: only a real MP4 or WebM is kept, under a safe name', async () => {
  const { uploadName, looksLikeVideo, VIDEO_TYPES, SERVED_TYPES } = await import('../src/lib/admin/uploads.ts')
  assert.equal(uploadName('/uploads/acme-ad-1f2e.mp4'), 'acme-ad-1f2e.mp4')
  assert.equal(uploadName('/uploads/photo-9a.webp'), 'photo-9a.webp')
  for (const bad of ['/uploads/../admin.json', '/uploads/a/b.mp4', '/uploads/Acme.mp4', '/uploads/a.exe', 'https://example.com/uploads/a.mp4', '/uploads/', '', null, undefined]) {
    assert.equal(uploadName(bad), null, String(bad))
  }
  const mp4 = Uint8Array.from([0, 0, 0, 0x20, ...Buffer.from('ftypisom')])
  const webm = Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81])
  assert.equal(looksLikeVideo(mp4, 'mp4'), true)
  assert.equal(looksLikeVideo(webm, 'webm'), true)
  assert.equal(looksLikeVideo(webm, 'mp4'), false, 'a WebM sent as an MP4')
  assert.equal(looksLikeVideo(mp4, 'webm'), false)
  assert.equal(looksLikeVideo(Buffer.from('<html><script>'), 'mp4'), false, 'a page sent as a video')
  assert.equal(looksLikeVideo(mp4.slice(0, 6), 'mp4'), false, 'too short to tell')
  assert.equal(looksLikeVideo(mp4, 'mov'), false)
  for (const extension of Object.values(VIDEO_TYPES)) assert.ok(SERVED_TYPES[extension]?.startsWith('video/'))
})

await check('a video is served in the parts a browser asks for', async () => {
  const { byteRange } = await import('../src/lib/admin/uploads.ts')
  assert.deepEqual(byteRange('bytes=0-', 1000), { start: 0, end: 999 })
  assert.deepEqual(byteRange('bytes=100-199', 1000), { start: 100, end: 199 })
  assert.deepEqual(byteRange('bytes=900-5000', 1000), { start: 900, end: 999 }, 'cut at the end of the file')
  assert.deepEqual(byteRange('bytes=-300', 1000), { start: 700, end: 999 }, 'the last 300 bytes')
  assert.deepEqual(byteRange('bytes=-5000', 1000), { start: 0, end: 999 })
  assert.equal(byteRange('bytes=1000-', 1000), 'unsatisfiable')
  assert.equal(byteRange('bytes=500-100', 1000), 'unsatisfiable')
  assert.equal(byteRange('bytes=0-', 0), 'unsatisfiable', 'an empty file')
  for (const whole of [null, '', 'bytes=-', 'bytes=0-1,5-9', 'items=0-1', 'bytes=a-b']) assert.equal(byteRange(whole, 1000), null, String(whole))
})

await check('the Advertise page shows the videos set to show, in the admin’s order, without the admin’s own fields', async () => {
  const ad = (id, published) => ({ id, advertiser: `Advertiser ${id}`, title: `Ad ${id}`, description: null, video: `/uploads/${id}.mp4`, poster: null, published, savedAt: '2026-12-09T08:00:00.000Z', savedBy: 'rbacadmin' })
  const ads = store.siteAdVideos({ ...store.emptyStore(), ads: [ad('b', true), ad('a', false), ad('c', true)] })
  assert.deepEqual(ads.map((a) => a.id), ['b', 'c'])
  assert.deepEqual(Object.keys(ads[0]).sort(), ['advertiser', 'description', 'id', 'poster', 'title', 'video'])
  assert.deepEqual(store.siteAdVideos(store.emptyStore()), [])

  const dir = await mkdtemp(path.join(tmpdir(), 'rbac-admin-'))
  process.env.ADMIN_DATA_DIR = dir
  try {
    // A file saved before there were advertisers' videos.
    await writeFile(path.join(dir, 'admin.json'), JSON.stringify({ articles: {}, deleted: [], live: null }))
    assert.deepEqual((await store.readAdminStore()).ads, [])
    await store.updateAdminStore((s) => {
      s.ads.push(ad('d', true))
    })
    assert.deepEqual((await store.readAdminStore()).ads.map((a) => a.id), ['d'])

    // Removing a video's file, and nothing outside the uploads.
    await mkdir(store.uploadsDir(), { recursive: true })
    await writeFile(path.join(store.uploadsDir(), 'd-1.mp4'), 'video')
    await store.removeUpload('d-1.mp4')
    await assert.rejects(stat(path.join(store.uploadsDir(), 'd-1.mp4')), { code: 'ENOENT' })
    await store.removeUpload('d-1.mp4')
    await store.removeUpload(null)
    await store.removeUpload('../admin.json')
    await stat(path.join(dir, 'admin.json'))
  } finally {
    delete process.env.ADMIN_DATA_DIR
    await rm(dir, { recursive: true, force: true })
  }
})

await check('on Netlify, the admin saves to Netlify Blobs (here a stand-in), not to the read-only disk', async () => {
  const { BlobsServer } = await import('@netlify/blobs/server')
  const dir = await mkdtemp(path.join(tmpdir(), 'rbac-blobs-'))
  const server = new BlobsServer({ directory: dir, token: 'test-token' })
  const { port } = await server.start()
  const context = { edgeURL: `http://localhost:${port}`, uncachedEdgeURL: `http://localhost:${port}`, siteID: 'rbac-test', token: 'test-token' }
  process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify(context)).toString('base64')
  try {
    assert.equal(store.usingNetlifyBlobs(), true)
    assert.deepEqual(await store.readAdminStore(), store.emptyStore(), 'nothing saved yet')
    await store.updateAdminStore((s) => {
      s.live = { facebookUrl: 'https://www.facebook.com/61576672141564/videos/1700251998166647', facebookTitle: '' }
    })
    assert.equal((await store.readAdminStore()).live.facebookUrl, 'https://www.facebook.com/61576672141564/videos/1700251998166647', 'read back at once')

    const bytes = Uint8Array.from([0, 0, 0, 0x20, ...Buffer.from('ftypisom'), 1, 2, 3])
    await store.saveUpload('kape-1a2b.mp4', bytes)
    assert.equal(await store.uploadExists('kape-1a2b.mp4'), true)
    assert.deepEqual(await store.readUploadBlob('kape-1a2b.mp4'), bytes)
    await store.removeUpload('kape-1a2b.mp4')
    assert.equal(await store.uploadExists('kape-1a2b.mp4'), false)
    assert.equal(await store.readUploadBlob('kape-1a2b.mp4'), null)
    await assert.rejects(store.saveUpload('../admin.json', bytes))

    // ADMIN_DATA_DIR still means files, even on Netlify.
    process.env.ADMIN_DATA_DIR = dir
    assert.equal(store.usingNetlifyBlobs(), false)
  } finally {
    delete process.env.ADMIN_DATA_DIR
    delete process.env.NETLIFY_BLOBS_CONTEXT
    await server.stop()
    await rm(dir, { recursive: true, force: true })
  }
  assert.equal(store.usingNetlifyBlobs(), false, 'away from Netlify: files')
})

await check('a disk the site cannot write to is reported as such, also when its folder cannot be made (Netlify without Blobs)', () => {
  assert.equal(store.isReadOnlyError(Object.assign(new Error('x'), { code: 'EROFS' })), true)
  assert.equal(store.isReadOnlyError(Object.assign(new Error("ENOENT: no such file or directory, mkdir '/var/task/.data'"), { code: 'ENOENT', syscall: 'mkdir' })), true)
  assert.equal(store.isReadOnlyError(Object.assign(new Error('x'), { code: 'ENOENT', syscall: 'open' })), false)
  assert.equal(store.isReadOnlyError(new Error('x')), false)
})

await check('the list of stories, a page at a time: 10 a page unless 20, 50 or 100 are picked, and any asked page shows one', async () => {
  const { perPage, paginate, pageLinks } = await import('../src/lib/admin/paging.ts')
  // How many a page: the address first, then the cookie, then 10; anything else is ignored.
  assert.equal(perPage(undefined, undefined), 10)
  assert.equal(perPage('50', '20'), 50)
  assert.equal(perPage(undefined, '100'), 100)
  for (const wrong of ['', '0', '7', '1000', '-10', 'all', '10abc']) assert.equal(perPage(wrong, undefined), 10, wrong)
  assert.equal(perPage('500', '20'), 20, 'a wrong address value falls back to the cookie')

  // 75 stories, 10 a page: 8 pages, the last with 5.
  const list = Array.from({ length: 75 }, (_, i) => i + 1)
  const first = paginate(list, undefined, 10)
  assert.deepEqual([first.page, first.pages, first.from, first.to, first.items], [1, 8, 1, 10, list.slice(0, 10)])
  const last = paginate(list, '8', 10)
  assert.deepEqual([last.page, last.from, last.to, last.items], [8, 71, 75, [71, 72, 73, 74, 75]])
  assert.equal(paginate(list, '99', 10).page, 8, 'past the end: the last page')
  for (const wrong of ['0', '-3', 'abc', '', 'Infinity']) assert.equal(paginate(list, wrong, 10).page, 1, wrong)
  assert.equal(paginate(list, '2.9', 10).page, 2)
  assert.deepEqual([paginate(list, undefined, 100).pages, paginate(list, undefined, 100).items.length], [1, 75])
  const none = paginate([], '3', 10)
  assert.deepEqual([none.page, none.pages, none.items], [1, 1, []])

  // The numbers in the pager: the first, the last and the nearby pages; null is "…".
  assert.deepEqual(pageLinks(1, 1), [1])
  assert.deepEqual(pageLinks(1, 2), [1, 2])
  assert.deepEqual(pageLinks(1, 8), [1, 2, null, 8])
  assert.deepEqual(pageLinks(4, 8), [1, 2, 3, 4, 5, null, 8], 'one page left out is shown, not "…"')
  assert.deepEqual(pageLinks(5, 8), [1, null, 4, 5, 6, 7, 8])
  assert.deepEqual(pageLinks(8, 8), [1, null, 7, 8])
  assert.deepEqual(pageLinks(5, 10), [1, null, 4, 5, 6, null, 10])
})

await check('the list of stories: its filters, its order, and the addresses of its views and of its buttons’ way back', async () => {
  const list = await import('../src/lib/admin/storyList.ts')
  const SECTIONS = ['news', 'entertainment', 'sports']
  const read = (params) => list.readListQuery(params, SECTIONS)

  // The address: what the list knows is kept, anything else left out.
  assert.deepEqual(read({}), list.EVERY_STORY)
  assert.deepEqual(read({ q: '  mango ', section: 'sports', status: 'hidden', place: 'top5', when: 'week', sort: 'title' }), {
    q: 'mango',
    section: 'sports',
    status: 'hidden',
    place: 'top5',
    when: 'week',
    sort: 'title',
  })
  assert.deepEqual(read({ section: 'weather', status: 'draft', place: 'toString', when: 'year', sort: 'random' }), list.EVERY_STORY)
  assert.equal(list.isFiltered(read({ sort: 'oldest' })), false, 'an order is not a filter')
  assert.equal(list.isFiltered(read({ status: 'live' })), true)

  const now = new Date('2026-12-12T04:00:00Z')
  const story = (id, over = {}) => ({
    article: { _id: id, title: `Story ${id}`, kicker: 'News', dek: '', slug: `story-${id}`, section: 'news', publishedAt: '2026-12-01T00:00:00Z', featured: false, top5: false, breaking: false, documentary: false, ...over.article },
    published: over.published ?? true,
    savedAt: over.savedAt ?? null,
  })
  const stories = [
    story('a', { article: { title: 'Mango shipment to Canada', publishedAt: '2026-12-11T10:00:00Z', top5: true } }),
    story('b', { article: { title: 'Gilas loses to Iran', section: 'sports', kicker: 'Basketball', publishedAt: '2026-12-05T10:00:00Z' }, published: false, savedAt: '2026-12-12T01:00:00Z' }),
    story('c', { article: { title: 'zebra crossing', dek: 'A new MANGO stand', publishedAt: '2026-11-20T10:00:00Z', featured: true }, savedAt: '2026-12-10T01:00:00Z' }),
    story('d', { article: { title: '10 things', slug: 'ten-things-mango', publishedAt: '2026-09-01T10:00:00Z' } }),
  ]
  const ids = (picked) => picked.map((s) => s.article._id).join('')
  const pick = (params, except) => ids(list.sortStories(list.filterStories(stories, read(params), now, except), read(params).sort))

  assert.equal(pick({}), 'abcd', 'newest first')
  assert.equal(pick({ sort: 'oldest' }), 'dcba')
  assert.equal(pick({ sort: 'title' }), 'dbac', 'A–Z, numbers by value, case ignored')
  assert.equal(pick({ sort: 'edited' }), 'bcad', 'last edited here first, then the rest newest first')
  assert.equal(pick({ q: 'mango' }), 'acd', 'the headline, the summary and the web address are searched, whatever the case')
  assert.equal(pick({ q: 'basketball' }), 'b', 'the kicker too')
  assert.equal(pick({ section: 'sports' }), 'b')
  assert.equal(pick({ status: 'live' }), 'acd')
  assert.equal(pick({ status: 'hidden' }), 'b')
  assert.equal(pick({ status: 'hidden', q: 'mango' }, 'status'), 'acd', 'counting both tabs leaves the status out')
  assert.equal(pick({ place: 'top5' }), 'a')
  assert.equal(pick({ place: 'featured' }), 'c')
  assert.equal(pick({ when: 'day' }), 'a', 'the past 24 hours')
  assert.equal(pick({ when: 'week' }), 'ab')
  assert.equal(pick({ when: 'month' }), 'abc')

  // The addresses of the list's views: only what differs from the whole list, newest first.
  assert.equal(list.listHref(list.EVERY_STORY), '/admin')
  assert.equal(list.listHref(read({ q: 'a b', section: 'news', sort: 'newest' }), {}, { per: 20, page: 3 }), '/admin?q=a+b&section=news&per=20&page=3')
  assert.equal(list.listHref(read({ status: 'hidden', place: 'top5', when: 'day', sort: 'oldest' }), { place: '' }, { page: 1 }), '/admin?status=hidden&when=day&sort=oldest')

  // A button's way back: the view it was pressed in, with its notice; never another site.
  assert.equal(list.backToList('/admin?section=news&per=20&page=2&saved=x&problem=y', { did: 'hid', story: 'a' }), '/admin?section=news&per=20&page=2&did=hid&story=a')
  for (const foreign of ['https://example.com/admin', '//example.com/admin', '/adminx', '/admin/../login', 'javascript:alert(1)', null, 42]) {
    assert.equal(list.backToList(foreign, { deleted: 'T' }), '/admin?deleted=T', String(foreign))
  }
})

// ── shows (the head's review, R9) ───────────────────────────────────────────

const shows = await import('../src/lib/admin/shows.ts')
const host = (name) => ({ name, slug: '', role: 'Host', avatar: null, initials: '' })
const program = (id, extra = {}) => ({
  _id: id,
  title: `Show ${id}`,
  slug: id,
  host: host('Tito J'),
  coverArt: { url: `/shows/${id}.jpg`, alt: `Show ${id} with Tito J on RBAC News`, crop: '16:9', width: 1280, height: 720 },
  streamUrl: '',
  description: '',
  schedule: [],
  episodes: [{ _key: 'e1', title: 'One', date: '2026-12-01', audioUrl: null, duration: null }],
  ...extra,
})
const entry = (p) => ({ program: p, savedAt: null, savedBy: null })
const showForm = (fields, rows = []) => {
  const form = new FormData()
  for (const [name, value] of Object.entries(fields)) form.set(name, value)
  form.set('rows', String(rows.length))
  rows.forEach((row, n) => {
    for (const day of row.days) form.append(`day-${n}`, day)
    form.set(`start-${n}`, row.start)
    form.set(`end-${n}`, row.end)
  })
  return form
}
const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const NOW = new Date('2026-12-12T03:00:00.000Z')

await check('the site shows the built-in shows with the admin’s changes, their episodes kept, without deleted ones; added ones come last', () => {
  const builtIn = [program('a'), program('b'), program('c')]
  const changes = {
    ...store.emptyStore(),
    programs: {
      a: { ...program('a', { title: 'Show a, new name' }), episodes: undefined, savedAt: '2026-12-12T00:00:00.000Z', savedBy: 'rbacadmin' },
      n: { ...program('n'), episodes: undefined, savedAt: '2026-12-12T00:00:00.000Z', savedBy: 'rbacadmin' },
    },
    deletedPrograms: ['c'],
  }
  for (const p of Object.values(changes.programs)) delete p.episodes
  const site = store.sitePrograms(builtIn, changes)
  assert.deepEqual(site.map((p) => p._id), ['a', 'b', 'n'])
  assert.equal(site[0].title, 'Show a, new name')
  assert.deepEqual(site[0].episodes, builtIn[0].episodes, 'a changed show keeps its episodes')
  assert.deepEqual(site[2].episodes, [], 'a new show has none yet')
  for (const p of site) for (const field of ['savedAt', 'savedBy']) assert.ok(!(field in p), `${field} stays in the admin`)
  const admin = store.adminPrograms(builtIn, changes)
  assert.deepEqual(admin.map((e) => e.savedBy), ['rbacadmin', null, 'rbacadmin'])
  assert.deepEqual(store.sitePrograms(builtIn, store.emptyStore()), builtIn, 'nothing saved: as built in')
})

await check('a show’s times on air: the days that share a time make one line of the form, and come back as the same schedule', () => {
  const schedule = [
    { day: 'fri', start: '09:00', end: '10:00' },
    { day: 'mon', start: '09:00', end: '10:00' },
    { day: 'sat', start: '14:00', end: '15:00' },
    { day: 'wed', start: '09:00', end: '10:00' },
  ]
  const rows = shows.airingRows(schedule)
  assert.deepEqual(rows, [
    { days: ['mon', 'wed', 'fri'], start: '09:00', end: '10:00' },
    { days: ['sat'], start: '14:00', end: '15:00' },
  ])
  const existing = entry(program('h', { schedule }))
  const saved = shows.showFromForm(showForm({ title: 'Show h', host: 'Tito J' }, rows), { existing, programs: [existing], username: 'rbacadmin', uploadedPicture: null, slugify, newId: 'x', now: NOW })
  assert.deepEqual(saved.schedule, [
    { day: 'mon', start: '09:00', end: '10:00' },
    { day: 'wed', start: '09:00', end: '10:00' },
    { day: 'fri', start: '09:00', end: '10:00' },
    { day: 'sat', start: '14:00', end: '15:00' },
  ])
  const values = shows.showFormValues(existing, 'h')
  assert.equal(values.featured, true)
  assert.equal(values.pictureAlt, '', 'a picture described as the form would by itself shows an empty box')
  assert.equal(values.picture, '/shows/h.jpg')
})

await check('changing a show’s host keeps its address, episodes and picture; a new show gets an address of its own and the studio picture', () => {
  const ratsada = entry(program('ratsada-24', { title: 'Ratsada 24', schedule: [{ day: 'mon', start: '09:00', end: '10:00' }] }))
  const context = { existing: ratsada, programs: [ratsada], username: 'rbacadmin', uploadedPicture: null, slugify, newId: 'program-new', now: NOW }
  const changed = shows.showFromForm(showForm({ title: '  Ratsada   24 ', host: 'DJ Babes', description: 'Morning news.' }, [{ days: ['mon'], start: '09:00', end: '10:00' }]), context)
  assert.equal(changed._id, 'ratsada-24')
  assert.equal(changed.slug, 'ratsada-24')
  assert.equal(changed.title, 'Ratsada 24')
  assert.deepEqual(changed.host, { name: 'DJ Babes', slug: '', role: 'Host', avatar: null, initials: 'DB' })
  assert.equal(changed.coverArt.url, '/shows/ratsada-24.jpg')
  assert.equal(changed.coverArt.width, 1280, 'the picture’s size is kept')
  assert.equal(changed.coverArt.alt, 'Ratsada 24 with DJ Babes on RBAC News', 'described anew from the new host')
  assert.equal(changed.description, 'Morning news.')
  assert.equal(changed.savedBy, 'rbacadmin')
  assert.equal(changed.savedAt, NOW.toISOString())
  assert.ok(!('episodes' in changed), 'episodes are not the form’s')

  const uploaded = shows.showFromForm(showForm({ title: 'Ratsada 24', host: 'DJ Babes', pictureAlt: 'The studio' }, []), { ...context, uploadedPicture: '/uploads/ratsada-1234abcd.jpg' })
  assert.deepEqual(uploaded.coverArt, { url: '/uploads/ratsada-1234abcd.jpg', alt: 'The studio', crop: '16:9' })
  assert.deepEqual(uploaded.schedule, [], 'no time: off the weekly schedule')

  const fresh = shows.showFromForm(showForm({ title: 'Ratsada 24', host: '' }, []), { ...context, existing: null })
  assert.equal(fresh._id, 'program-new')
  assert.equal(fresh.slug, 'ratsada-24-2', 'the address of another show is not taken')
  assert.equal(fresh.host, null)
  assert.deepEqual(fresh.coverArt, { url: shows.PLACEHOLDER_COVER, alt: 'Ratsada 24 on RBAC News', crop: '16:9' })
  assert.equal(shows.showFormValues(entry({ ...fresh, episodes: [] }), null).picture, null, 'the studio picture is not offered as its own')
})

await check('a show’s times are refused when they are not whole, end before they start, overlap, or take another show’s time (naming it)', () => {
  const kabarangay = entry(program('kabarangay', { title: 'Kabarangay', schedule: [{ day: 'mon', start: '09:00', end: '10:00' }] }))
  const hangout = entry(program('hangout', { title: 'Hangout Session', schedule: [{ day: 'mon', start: '12:00', end: '13:00' }] }))
  const context = { existing: hangout, programs: [kabarangay, hangout], username: 'rbacadmin', uploadedPicture: null, slugify, newId: 'x', now: NOW }
  const refused = (rows, fields = {}) => shows.showFromForm(showForm({ title: 'Hangout Session', host: 'DJ Babes', ...fields }, rows), context)

  assert.deepEqual(refused([], { title: ' ' }), { error: 'Write the show’s name.', field: 'title' })
  assert.equal(refused([{ days: [], start: '09:00', end: '10:00' }]).field, 'day-0-mon')
  assert.equal(refused([{ days: ['tue'], start: '', end: '10:00' }]).field, 'start-0')
  assert.equal(refused([{ days: ['tue'], start: '09:00', end: '' }]).field, 'end-0')
  assert.equal(refused([{ days: ['tue'], start: '9am', end: '10:00' }]).field, 'start-0')
  assert.match(refused([{ days: ['tue'], start: '10:00', end: '09:00' }]).error, /must end after it starts/)
  assert.match(refused([{ days: ['tue'], start: '10:00', end: '10:00' }]).error, /must end after it starts/)
  const own = refused([
    { days: ['tue'], start: '12:00', end: '13:00' },
    { days: ['tue', 'thu'], start: '12:30', end: '13:30' },
  ])
  assert.deepEqual(own, { error: 'Two of its times overlap on Tuesday: 12:00 PM–1:00 PM and 12:30 PM–1:30 PM.', field: 'start-1' })
  const taken = refused([{ days: ['mon', 'wed'], start: '09:30', end: '10:30' }])
  assert.deepEqual(taken, {
    error: '“Kabarangay” is on air on Monday from 9:00 AM to 10:00 AM. Change or remove its time first, or choose another time.',
    field: 'start-0',
  })
  // Back to back is not an overlap, and the show's own old time is its to keep.
  const fine = refused([{ days: ['mon'], start: '10:00', end: '13:00' }])
  assert.deepEqual(fine.schedule, [{ day: 'mon', start: '10:00', end: '13:00' }])
  // An empty line is left out.
  assert.deepEqual(refused([{ days: [], start: '', end: '' }]).schedule, [])
})

await check('the admin’s saved shows and featured show are kept in .data/admin.json; unset, the built-in featured show stands', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'rbac-admin-'))
  process.env.ADMIN_DATA_DIR = dir
  try {
    const empty = await store.readAdminStore()
    assert.deepEqual(empty.programs, {})
    assert.deepEqual(empty.deletedPrograms, [])
    assert.ok(!('featuredProgram' in empty), 'not set: as built in')
    await store.updateAdminStore((s) => {
      s.featuredProgram = null
      s.deletedPrograms.push('c')
    })
    const saved = await store.readAdminStore()
    assert.equal(saved.featuredProgram, null, 'none featured is kept as such')
    assert.deepEqual(saved.deletedPrograms, ['c'])
  } finally {
    delete process.env.ADMIN_DATA_DIR
    await rm(dir, { recursive: true, force: true })
  }
})

await check('a scheduled story goes out at its time; an hourly filler stays out when another story went out in the hour before its time', async () => {
  const { dueNow, isDue, FILLER_WINDOW_MS } = await import('../src/lib/admin/scheduled.ts')
  // Times in Manila: "15:00" is 3:00 PM on 12 December 2026.
  const at = (hhmm) => new Date(`2026-12-12T${hhmm}:00+08:00`)
  const entry = (id, hhmm, over = {}) => ({ id, publishedAt: at(hhmm).toISOString(), published: false, schedule: 'scheduled', filler: false, ...over })
  const out = (id, hhmm, over = {}) => entry(id, hhmm, { published: true, schedule: null, ...over })
  const now = at('15:00')
  const none = { publish: [], skip: [] }

  assert.equal(FILLER_WINDOW_MS, 60 * 60_000)
  // A story set for 3:00 PM goes out at 3:00 PM, not a minute before.
  assert.equal(isDue(entry('a', '15:00'), now), true)
  assert.deepEqual(dueNow([entry('a', '15:00')], now), { publish: ['a'], skip: [] })
  assert.deepEqual(dueNow([entry('a', '15:00')], at('14:59')), none)
  assert.deepEqual(dueNow([entry('a', '15:01')], now), none)
  // Late (a minute the cron missed): it still goes out, the earliest first.
  assert.deepEqual(dueNow([entry('b', '14:30'), entry('a', '13:00')], now).publish, ['a', 'b'])
  // Only stories still waiting: a hidden one, one on the site, a cancelled or a skipped one stays as it is.
  assert.deepEqual(dueNow([entry('h', '14:00', { schedule: null }), out('p', '14:00', { schedule: 'scheduled' }), entry('s', '14:00', { schedule: 'skipped' })], now), none)

  const filler = entry('f', '15:00', { filler: true })
  // An hourly filler goes out when nothing went out in the hour before its time…
  assert.deepEqual(dueNow([filler], now), { publish: ['f'], skip: [] })
  assert.deepEqual(dueNow([filler, out('early', '14:00')], now), { publish: ['f'], skip: [] }, 'a full hour before is not within the hour')
  // …and stays out when another story did, real-time or scheduled, even one going out in the same minute.
  assert.deepEqual(dueNow([filler, out('live', '14:20')], now), { publish: [], skip: ['f'] })
  assert.deepEqual(dueNow([filler, out('same', '15:00')], now), { publish: [], skip: ['f'] }, 'one dated at its very time counts')
  assert.deepEqual(dueNow([filler, entry('s', '14:30')], now), { publish: ['s'], skip: ['f'] })
  assert.deepEqual(dueNow([entry('a-filler', '15:00', { filler: true }), entry('z-story', '15:00')], now), { publish: ['z-story'], skip: ['a-filler'] }, 'at the same time, the story goes first')
  // Another filler that went out does not keep it out, nor does a story dated after its time.
  assert.deepEqual(dueNow([filler, out('g', '14:30', { filler: true })], now), { publish: ['f'], skip: [] })
  assert.deepEqual(dueNow([entry('f2', '14:00', { filler: true }), out('after', '14:30')], now), { publish: ['f2'], skip: [] })
})

await check('the list’s tabs: a scheduled story is under Scheduled, a skipped filler under Hidden', async () => {
  const list = await import('../src/lib/admin/storyList.ts')
  const read = (params) => list.readListQuery(params, ['news'])
  assert.equal(read({ status: 'scheduled' }).status, 'scheduled')
  const story = (id, published, schedule) => ({
    article: { _id: id, title: `Story ${id}`, kicker: 'News', dek: '', slug: `story-${id}`, section: 'news', publishedAt: '2026-12-12T00:00:00Z', featured: false, top5: false, breaking: false, documentary: false },
    published,
    schedule,
    savedAt: null,
  })
  const stories = [story('a', true, null), story('b', false, 'scheduled'), story('c', false, null), story('d', false, 'skipped'), story('e', false, undefined)]
  const pick = (status) => list.filterStories(stories, read({ status }), new Date('2026-12-12T04:00:00Z')).map((s) => s.article._id).join('')
  assert.equal(pick('live'), 'a')
  assert.equal(pick('scheduled'), 'b')
  assert.equal(pick('hidden'), 'cde', 'a skipped filler, and a story saved before scheduling existed, are hidden')
  assert.equal(list.statusOf({ published: true, schedule: 'scheduled' }), 'live', 'a story on the site is on the site')
})

console.log(`\n${passed} admin checks passed.`)
