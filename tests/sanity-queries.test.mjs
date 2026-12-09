// Runs the GROQ queries of the Sanity content source against a small mock dataset shaped like
// the schema in src/sanity/schemaTypes, and checks the results have the shapes the site expects.
// No Sanity project is needed.
//
// Usage: node tests/sanity-queries.test.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { evaluate, parse } from 'groq-js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
// The queries file holds plain template strings, so it loads as JavaScript on any Node version.
const source = fs.readFileSync(path.join(ROOT, 'src', 'lib', 'content', 'sanity-queries.ts'), 'utf8')
const queries = await import('data:text/javascript,' + encodeURIComponent(source))

const hour = 60 * 60 * 1000
const ago = (hours) => new Date(Date.now() - hours * hour).toISOString()
const block = (key, text, extra = {}) => ({ _type: 'block', _key: key, style: 'normal', markDefs: [], children: [{ _type: 'span', _key: key + 's', text, marks: [] }], ...extra })
const image = (ref) => ({ _type: 'image', asset: { _type: 'reference', _ref: ref }, hotspot: { x: 0.25, y: 0.5 } })

const dataset = [
  { _id: 'image-hero', _type: 'sanity.imageAsset', url: 'https://cdn.sanity.io/images/p/production/hero.jpg', metadata: { dimensions: { width: 1920, height: 1080 } } },
  { _id: 'image-body', _type: 'sanity.imageAsset', url: 'https://cdn.sanity.io/images/p/production/body.jpg' },
  { _id: 'image-face', _type: 'sanity.imageAsset', url: 'https://cdn.sanity.io/images/p/production/face.jpg' },
  { _id: 'file-audio', _type: 'sanity.fileAsset', url: 'https://cdn.sanity.io/files/p/production/clip.mp3' },
  {
    _id: 'author-1', _type: 'author', _createdAt: ago(900), name: 'Marisol Dagohoy', slug: { current: 'marisol-dagohoy' }, role: 'Senior Correspondent',
    bio: 'Covers local government.', avatar: { ...image('image-face'), alt: 'Portrait of Marisol' }, socials: [{ _key: 's1', platform: 'x', url: 'https://x.com/rbacnews' }],
  },
  { _id: 'author-2', _type: 'author', _createdAt: ago(800), name: 'Teddy Villaflor', slug: { current: 'teddy-villaflor' } },
  { _id: 'author-3', _type: 'author', _createdAt: ago(700), name: 'No Slug Yet' },
  { _id: 'tag-2', _type: 'tag', _createdAt: ago(500), name: 'Zambales', slug: { current: 'zambales' } },
  { _id: 'tag-1', _type: 'tag', _createdAt: ago(600), name: 'Weather', slug: { current: 'weather' } },
  {
    _id: 'article-1', _type: 'article', title: 'Signal No. 2 raised', slug: { current: 'signal-no-2' }, section: 'news', kicker: 'Weather', dek: 'Classes are suspended.',
    heroImage: { ...image('image-hero'), _type: 'heroImage', alt: 'Storm clouds', caption: 'Clouds build.', credit: 'RBAC', aspect: '16:9' },
    author: { _type: 'reference', _ref: 'author-1' },
    tags: [{ _key: 't1', _type: 'reference', _ref: 'tag-1' }, { _key: 't2', _type: 'reference', _ref: 'tag-2' }],
    status: 'published', publishedAt: ago(2), updatedAt: ago(1), type: 'liveblog', breaking: true, top5: true,
    dateOnly: true, sourceUrl: 'https://www.facebook.com/rbacnews/posts/1', videoSeconds: 95,
    body: [
      block('b1', 'The weather bureau raised the signal.'),
      { _type: 'imageBlock', _key: 'b2', image: image('image-body'), alt: 'A wet street', caption: 'Flooding.', credit: 'RBAC', crop: '3:2' },
      { _type: 'audioBlock', _key: 'b3', title: 'Radio cut', file: { _type: 'file', asset: { _type: 'reference', _ref: 'file-audio' } }, duration: 120 },
      { _type: 'audioBlock', _key: 'b4', title: 'External cut', url: 'https://example.com/cut.mp3' },
      { _type: 'pullquote', _key: 'b5', text: 'We would rather move families tonight.', attribution: 'Spokesperson' },
      { _type: 'videoBlock', _key: 'b6', url: 'https://www.youtube.com/watch?v=abc123', caption: 'The briefing.' },
      { _type: 'gallery', _key: 'b7', caption: 'The day in pictures.', images: [{ _type: 'imageBlock', _key: 'g1', image: image('image-body'), alt: 'One' }, { _type: 'imageBlock', _key: 'g2', image: image('image-hero'), alt: 'Two' }] },
    ],
    liveUpdates: [
      { _key: 'u1', _type: 'liveUpdate', time: ago(1), title: 'Free rides extended', body: [block('u1b', 'Until 10 p.m.')], pinned: true },
      { _key: 'u2', _type: 'liveUpdate', time: ago(1.5), title: 'Schools report half attendance', body: [block('u2b', 'Three schools.')] },
    ],
  },
  { _id: 'article-2', _type: 'article', title: 'Still a draft', slug: { current: 'still-a-draft' }, section: 'sports', status: 'draft', publishedAt: ago(3), author: { _type: 'reference', _ref: 'author-2' } },
  { _id: 'article-3', _type: 'article', title: 'Scheduled for later', slug: { current: 'scheduled' }, section: 'news', status: 'published', publishedAt: ago(-5), author: { _type: 'reference', _ref: 'author-2' } },
  { _id: 'article-4', _type: 'article', title: 'Bare minimum', slug: { current: 'bare-minimum' }, section: 'entertainment', status: 'published', publishedAt: ago(30) },
  {
    _id: 'program-2', _type: 'program', title: 'Tanghali Hits', slug: { current: 'tanghali-hits' }, host: { _type: 'reference', _ref: 'author-2' },
    coverArt: { ...image('image-body'), alt: 'A microphone' }, description: 'Afternoon music.', streamUrl: 'https://stream.example.com/live.mp3',
    schedule: [{ _key: 'd1', day: 'mon', start: '13:00', end: '16:00' }],
    episodes: [
      { _key: 'e1', title: 'Uploaded episode', date: '2026-12-03', audioFile: { _type: 'file', asset: { _type: 'reference', _ref: 'file-audio' } }, duration: 1800 },
      { _key: 'e2', title: 'Linked episode', date: '2026-12-02', audioUrl: 'https://example.com/e2.mp3' },
    ],
  },
  { _id: 'program-1', _type: 'program', title: 'Umagang Balita', slug: { current: 'umagang-balita' } },
  {
    _id: 'program-3', _type: 'program', title: 'Ratsada 24', slug: { current: 'ratsada-24' }, hostName: 'Jake Ramirez',
    episodes: [{ _key: 'v1', title: 'On YouTube', date: '2026-03-06', videoId: 'https://www.youtube.com/watch?v=CCzfl1aMX10', duration: 3087 }],
  },
  {
    _id: 'liveStatus', _type: 'liveStatus', isLive: true, youtubeUrl: 'https://www.youtube.com/watch?v=live123', title: 'RBAC News Live', nextProgram: { _type: 'reference', _ref: 'program-2' },
    facebookUrl: 'https://www.facebook.com/rbacnews/videos/123/', facebookTitle: 'Balita ngayon',
  },
  {
    _id: 'siteSettings', _type: 'siteSettings', siteName: 'RBAC News', tagline: 'Stories that matter.', email: 'news@example.com',
    packages: [{ _key: 'p1', name: 'Starter', audience: 'Local businesses', includes: ['10 radio spots'] }, { _key: 'p2', name: 'Growth', price: '₱25,000', highlight: true }],
    audienceStats: [{ _key: 'a1', label: 'Monthly listeners', value: '12,400' }],
    ticker: { labels: ['BREAKING'], items: ['Line one', 'Line two'] },
  },
]

async function run(query, params = { preview: false }) {
  const value = await evaluate(parse(query, { params }), { dataset, params })
  return value.get()
}

let passed = 0
async function test(name, fn) {
  try {
    await fn()
    passed++
    console.log('  ok    ' + name)
  } catch (error) {
    console.log('  FAIL  ' + name + '\n        ' + String(error.message).split('\n').join('\n        '))
    process.exitCode = 1
  }
}

console.log('Sanity queries against a mock dataset')

await test('articles: only published stories whose time has come, newest first', async () => {
  const articles = await run(queries.ARTICLES)
  assert.deepEqual(articles.map((a) => a.slug), ['signal-no-2', 'bare-minimum'])
})

await test('articles: draft mode also shows drafts and scheduled stories', async () => {
  const articles = await run(queries.ARTICLES, { preview: true })
  assert.deepEqual(articles.map((a) => a.slug), ['scheduled', 'signal-no-2', 'still-a-draft', 'bare-minimum'])
})

await test('article: fields, references and assets are resolved', async () => {
  const [article] = await run(queries.ARTICLES)
  assert.equal(article._id, 'article-1')
  assert.equal(article.section, 'news')
  assert.deepEqual(article.heroImage, {
    url: 'https://cdn.sanity.io/images/p/production/hero.jpg', alt: 'Storm clouds', caption: 'Clouds build.', credit: 'RBAC', crop: '16:9', hotspot: { x: 0.25, y: 0.5 }, width: 1920, height: 1080,
  })
  assert.deepEqual([article.dateOnly, article.sourceUrl, article.videoSeconds], [true, 'https://www.facebook.com/rbacnews/posts/1', 95])
  assert.deepEqual(article.author, { name: 'Marisol Dagohoy', slug: 'marisol-dagohoy', role: 'Senior Correspondent', avatar: { url: 'https://cdn.sanity.io/images/p/production/face.jpg', alt: 'Portrait of Marisol', hotspot: { x: 0.25, y: 0.5 } } })
  assert.deepEqual(article.tags, [{ name: 'Weather', slug: 'weather' }, { name: 'Zambales', slug: 'zambales' }])
  assert.equal(article.type, 'liveblog')
  assert.deepEqual([article.breaking, article.top5, article.featured, article.documentary], [true, true, false, false])
  assert.ok(article.publishedAt && article.updatedAt)
})

await test('article body: text blocks pass through, asset blocks get URLs', async () => {
  const [article] = await run(queries.ARTICLES)
  const byKey = Object.fromEntries(article.body.map((b) => [b._key, b]))
  assert.equal(byKey.b1.children[0].text, 'The weather bureau raised the signal.')
  assert.equal(byKey.b2.url, 'https://cdn.sanity.io/images/p/production/body.jpg')
  assert.deepEqual([byKey.b2.alt, byKey.b2.caption, byKey.b2.credit, byKey.b2.crop], ['A wet street', 'Flooding.', 'RBAC', '3:2'])
  assert.deepEqual(byKey.b2.hotspot, { x: 0.25, y: 0.5 })
  assert.equal(byKey.b3.fileUrl, 'https://cdn.sanity.io/files/p/production/clip.mp3')
  assert.equal(byKey.b4.url, 'https://example.com/cut.mp3')
  assert.equal(byKey.b5.text, 'We would rather move families tonight.')
  assert.equal(byKey.b6.url, 'https://www.youtube.com/watch?v=abc123')
  assert.deepEqual(byKey.b7.images.map((i) => [i.url, i.alt]), [['https://cdn.sanity.io/images/p/production/body.jpg', 'One'], ['https://cdn.sanity.io/images/p/production/hero.jpg', 'Two']])
})

await test('article live updates: time, title, body, pinned', async () => {
  const [article] = await run(queries.ARTICLES)
  assert.equal(article.liveUpdates.length, 2)
  assert.deepEqual(Object.keys(article.liveUpdates[0]).sort(), ['_key', 'body', 'pinned', 'time', 'title'])
  assert.equal(article.liveUpdates[0].pinned, true)
  assert.equal(article.liveUpdates[0].body[0].children[0].text, 'Until 10 p.m.')
})

await test('article with only the required fields: safe defaults', async () => {
  const article = (await run(queries.ARTICLES))[1]
  assert.deepEqual(
    { kicker: article.kicker, dek: article.dek, tags: article.tags, body: article.body, type: article.type, breaking: article.breaking, author: article.author, heroImage: article.heroImage, liveUpdates: article.liveUpdates, dateOnly: article.dateOnly, sourceUrl: article.sourceUrl, videoSeconds: article.videoSeconds },
    { kicker: '', dek: '', tags: [], body: [], type: 'standard', breaking: false, author: null, heroImage: null, liveUpdates: null, dateOnly: false, sourceUrl: null, videoSeconds: null },
  )
})

await test('authors: in creation order, without the one that has no slug', async () => {
  const authors = await run(queries.AUTHORS)
  assert.deepEqual(authors.map((a) => a.slug), ['marisol-dagohoy', 'teddy-villaflor'])
  assert.deepEqual(authors[0].socials, [{ platform: 'x', url: 'https://x.com/rbacnews' }])
  assert.deepEqual(authors[1], { name: 'Teddy Villaflor', slug: 'teddy-villaflor', role: '', bio: '', avatar: null, socials: [] })
})

await test('tags: in creation order', async () => {
  assert.deepEqual(await run(queries.TAGS), [{ name: 'Weather', slug: 'weather' }, { name: 'Zambales', slug: 'zambales' }])
})

await test('programs: host, cover art, schedule and episode audio', async () => {
  const programs = await run(queries.PROGRAMS)
  const hits = programs.find((p) => p.slug === 'tanghali-hits')
  assert.equal(hits.host.name, 'Teddy Villaflor')
  assert.equal(hits.host.avatar, null)
  assert.equal(hits.coverArt.url, 'https://cdn.sanity.io/images/p/production/body.jpg')
  assert.deepEqual(hits.schedule, [{ day: 'mon', start: '13:00', end: '16:00' }])
  assert.deepEqual(hits.episodes.map((e) => e.audioUrl), ['https://cdn.sanity.io/files/p/production/clip.mp3', 'https://example.com/e2.mp3'])
  const ratsada = programs.find((p) => p.slug === 'ratsada-24')
  assert.deepEqual([ratsada.host, ratsada.hostName], [null, 'Jake Ramirez'])
  assert.equal(ratsada.episodes[0].videoId, 'https://www.youtube.com/watch?v=CCzfl1aMX10')
  const bare = programs.find((p) => p.slug === 'umagang-balita')
  assert.deepEqual({ host: bare.host, coverArt: bare.coverArt, schedule: bare.schedule, episodes: bare.episodes, streamUrl: bare.streamUrl, description: bare.description }, { host: null, coverArt: null, schedule: [], episodes: [], streamUrl: '', description: '' })
})

await test('live status: flags and the next program as a slug', async () => {
  const live = await run(queries.LIVE_STATUS)
  assert.deepEqual(live, { isLive: true, youtubeUrl: 'https://www.youtube.com/watch?v=live123', youtubeChannelId: null, title: 'RBAC News Live', nextProgram: 'tanghali-hits', lastStreamUrl: null })
})

await test('Facebook live: the address and title an editor set', async () => {
  assert.deepEqual(await run(queries.FACEBOOK_LIVE), { facebookUrl: 'https://www.facebook.com/rbacnews/videos/123/', facebookTitle: 'Balita ngayon' })
})

await test('site settings: packages and audience figures', async () => {
  const site = await run(queries.SITE_SETTINGS)
  assert.equal(site.email, 'news@example.com')
  assert.equal(site.phone, null)
  assert.deepEqual(site.packages, [
    { name: 'Starter', price: '', audience: 'Local businesses', includes: ['10 radio spots'], highlight: false },
    { name: 'Growth', price: '₱25,000', audience: '', includes: [], highlight: true },
  ])
  assert.deepEqual(site.audienceStats, [{ label: 'Monthly listeners', value: '12,400', note: null }])
  assert.deepEqual(site.ticker, { labels: ['BREAKING'], items: ['Line one', 'Line two'] })
})

console.log(`${passed} passed${process.exitCode ? ', some failed' : ''}`)
