// Checks what scripts/sanity-import.mjs would put in Sanity: every field is one the Studio knows,
// every picture is found, and the site's own queries (src/lib/content/sanity-queries.ts) read the
// imported content back as the built-in content has it. The import is simulated here: pictures
// become Sanity asset documents, as Sanity's importer makes them. No Sanity project is needed.
//
// Usage: node tests/sanity-import.test.mjs   (Node 23.6 or later: it loads the TypeScript source)
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { evaluate, parse } from 'groq-js'
import { buildDocuments } from '../scripts/sanity-import.mjs'
import { schemaTypes } from './helpers/sanity-schema.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const seed = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'content', 'seed', name), 'utf8'))
const queries = await import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(path.join(ROOT, 'src', 'lib', 'content', 'sanity-queries.ts'), 'utf8')))

const docs = buildDocuments(ROOT)
let passed = 0
const check = async (name, run) => {
  await run()
  passed++
  console.log(`ok   ${name}`)
}

// ── every field is one the Studio knows ─────────────────────────────────────

const types = new Map(schemaTypes.map((type) => [type.name, type]))
const IMAGE_KEYS = new Set(['asset', 'hotspot', 'crop', '_sanityAsset'])
const PLAIN = new Set(['string', 'text', 'url', 'number', 'boolean', 'datetime', 'date', 'slug', 'reference', 'file', 'block'])

/** Problems with `value` as a value of the schema type `def` (a field, an array member or a type). */
function problemsOf(value, def, where) {
  const named = types.get(def.type)
  if (named && named !== def) return problemsOf(value, named, where)
  if (PLAIN.has(def.type) || value === null || typeof value !== 'object') return []
  if (def.type === 'array') {
    if (!Array.isArray(value)) return [`${where}: not a list`]
    return value.flatMap((item, i) => {
      if (typeof item !== 'object') return []
      if (!item._key) return [`${where}[${i}]: no _key`]
      const member = def.of.find((m) => (m.name ?? m.type) === (item._type ?? m.type) || (item._type === 'reference' && m.type === 'reference'))
      return member ? problemsOf(item, member, `${where}[${i}]`) : [`${where}[${i}]: type ${item._type} is not allowed here`]
    })
  }
  const fields = new Map((def.fields ?? []).map((field) => [field.name, field]))
  const isImage = def.type === 'image'
  return Object.entries(value).flatMap(([key, inner]) => {
    if (key === '_type' || key === '_key' || key === '_id') return []
    if (isImage && IMAGE_KEYS.has(key)) return []
    const field = fields.get(key)
    return field ? problemsOf(inner, field, `${where}.${key}`) : [`${where}.${key}: not a field of ${def.name ?? def.type}`]
  })
}

await check('every document, field and list item is one the Studio knows', async () => {
  const problems = docs.flatMap((doc) => {
    const type = types.get(doc._type)
    return type ? problemsOf(doc, type, `${doc._id}`) : [`${doc._id}: unknown type ${doc._type}`]
  })
  assert.deepEqual(problems.slice(0, 10), [])
})

await check('the required fields are filled, so an editor can publish a change without fixing them first', async () => {
  const required = { article: ['title', 'slug', 'section', 'kicker', 'dek', 'author', 'status', 'publishedAt'], program: ['title', 'slug'], author: ['name', 'slug'] }
  for (const doc of docs) for (const field of required[doc._type] ?? []) assert.ok(doc[field], `${doc._id} has ${field}`)
  for (const doc of docs.filter((d) => d._type === 'article')) {
    assert.ok(doc.heroImage?.alt, `${doc._id} picture has alt text`)
    assert.ok(['3:2', '16:9', '4:5'].includes(doc.heroImage.aspect), `${doc._id} picture has a crop`)
  }
  for (const doc of docs.filter((d) => d._type === 'program')) for (const e of doc.episodes) assert.match(e.date, /^\d{4}-\d{2}-\d{2}$/)
  assert.equal(new Set(docs.map((d) => d._id)).size, docs.length, 'no two documents share an id')
})

await check('every picture is found: on this computer or on Unsplash', async () => {
  const sources = docs.flatMap((doc) => JSON.stringify(doc).match(/image@[^"]+/g) ?? [])
  assert.ok(sources.length >= 83, `${sources.length} pictures`)
  for (const source of sources) {
    const address = source.slice('image@'.length)
    if (address.startsWith('file:')) assert.ok(fs.existsSync(fileURLToPath(address)), address)
    else assert.match(address, /^https:\/\/images\.unsplash\.com\/.+w=1920/)
  }
})

// ── imported, the site reads it back as the built-in content ───────────────

// What Sanity's importer does with a picture: uploads it as an asset and points the image at it.
const assets = new Map()
const dimensions = new Map(seed('articles.json').map((a) => [a.heroImage.url, a.heroImage]))
const imported = JSON.parse(JSON.stringify(docs), (key, value) => {
  if (value && typeof value === 'object' && typeof value._sanityAsset === 'string') {
    const { _sanityAsset, ...image } = value
    const id = `image-${createHash('sha1').update(_sanityAsset).digest('hex')}-1920x1080-jpg`
    const local = _sanityAsset.startsWith('image@file:') ? '/' + path.relative(path.join(ROOT, 'public'), fileURLToPath(_sanityAsset.slice(6))).split(path.sep).join('/') : null
    const size = local ? dimensions.get(local) : null
    assets.set(id, {
      _id: id,
      _type: 'sanity.imageAsset',
      url: `https://cdn.sanity.io/images/p/production/${id}.jpg`,
      metadata: { dimensions: { width: size?.width ?? 1920, height: size?.height ?? 1080 } },
    })
    return { ...image, asset: { _type: 'reference', _ref: id } }
  }
  return value
})
const dataset = [...imported, ...assets.values()]
const run = async (query, params = { preview: false }) => (await evaluate(parse(query, { params }), { dataset, params })).get()

await check('articles: the same stories, in the same order, with the same words and flags', async () => {
  const builtIn = seed('articles.json')
  const fromSanity = await run(queries.ARTICLES)
  const byId = new Map(builtIn.map((a) => [a._id, a]))
  assert.equal(fromSanity.length, builtIn.length)
  assert.deepEqual(fromSanity.map((a) => a._id), [...builtIn].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).map((a) => a._id))
  for (const article of fromSanity) {
    const original = byId.get(article._id)
    for (const field of ['title', 'slug', 'section', 'kicker', 'dek', 'publishedAt', 'type', 'breaking', 'top5', 'featured', 'documentary', 'body']) {
      assert.deepEqual(article[field], original[field], `${article._id} ${field}`)
    }
    assert.equal(article.dateOnly, Boolean(original.dateOnly), `${article._id} dateOnly`)
    assert.equal(article.sourceUrl, original.sourceUrl ?? null, `${article._id} sourceUrl`)
    assert.equal(article.videoSeconds, original.videoSeconds ?? null, `${article._id} videoSeconds`)
    assert.equal(article.author.slug, original.author)
    assert.deepEqual(article.tags.map((t) => t.slug), original.tags)
    assert.match(article.heroImage.url, /^https:\/\/cdn\.sanity\.io\//)
    assert.deepEqual([article.heroImage.alt, article.heroImage.credit ?? null], [original.heroImage.alt, original.heroImage.credit ?? null])
    if (original.heroImage.width) assert.deepEqual([article.heroImage.width, article.heroImage.height], [original.heroImage.width, original.heroImage.height])
  }
})

await check('authors and tags', async () => {
  const authors = await run(queries.AUTHORS)
  assert.deepEqual(
    authors.map((a) => ({ name: a.name, slug: a.slug, role: a.role, bio: a.bio, socials: a.socials })),
    seed('authors.json').map((a) => ({ name: a.name, slug: a.slug, role: a.role, bio: a.bio, socials: a.socials })),
  )
  assert.deepEqual((await run(queries.TAGS)).map((t) => t.slug).sort(), seed('tags.json').map((t) => t.slug).sort())
})

await check('programs: hosts by name, schedules and every episode with its YouTube video', async () => {
  const builtIn = seed('programs.json')
  const fromSanity = await run(queries.PROGRAMS)
  assert.equal(fromSanity.length, builtIn.length)
  for (const original of builtIn) {
    const program = fromSanity.find((p) => p._id === original._id)
    assert.ok(program, original._id)
    assert.deepEqual([program.title, program.slug, program.description, program.streamUrl], [original.title, original.slug, original.description, original.streamUrl])
    assert.equal(program.host?.slug ?? null, original.host)
    assert.equal(program.hostName ?? null, original.host ? null : (original.hostName ?? null))
    assert.deepEqual(program.schedule, original.schedule)
    assert.match(program.coverArt.url, /^https:\/\/cdn\.sanity\.io\//)
    assert.deepEqual(
      program.episodes.map((e) => [e._key, e.title, e.date, e.videoId, e.duration]),
      original.episodes.map((e) => [e._key, e.title, e.date, e.videoId ?? null, e.duration ?? null]),
    )
  }
})

await check('live status and site settings, with the ticker; no Facebook address until an editor sets one', async () => {
  const live = seed('live.json')
  assert.deepEqual(await run(queries.LIVE_STATUS), {
    isLive: live.isLive,
    youtubeUrl: live.youtubeUrl,
    youtubeChannelId: live.youtubeChannelId,
    title: live.title,
    nextProgram: live.nextProgram,
    lastStreamUrl: live.lastStreamUrl,
  })
  assert.deepEqual(await run(queries.FACEBOOK_LIVE), { facebookUrl: null, facebookTitle: null })
  const site = seed('site.json')
  const settings = await run(queries.SITE_SETTINGS)
  for (const field of ['siteName', 'tagline', 'description', 'email', 'phone', 'address', 'socials', 'ticker']) assert.deepEqual(settings[field], site[field], field)
})

console.log(`\n${passed} checks passed (${docs.length} documents)`)
