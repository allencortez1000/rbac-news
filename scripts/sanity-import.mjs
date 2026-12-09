#!/usr/bin/env node
/**
 * Copies the site's built-in content into a Sanity dataset, so the Studio (the admin, at /studio)
 * starts with everything the site shows today: the official site's posts with their pictures, the
 * newsroom author, the radio programmes and their episodes, the live status and the site settings.
 *
 * Usage, from the project folder:
 *   npx sanity login                           once, in the browser: no token is needed
 *   node scripts/sanity-import.mjs             writes .sanity-import/rbac-news.ndjson
 *   node scripts/sanity-import.mjs --import    writes it, then imports it with the Sanity CLI
 *
 * The project and dataset come from NEXT_PUBLIC_SANITY_PROJECT_ID and NEXT_PUBLIC_SANITY_DATASET,
 * read from .env.local if they are not set. Documents already in the dataset are kept as they are,
 * so running it again never undoes an editor's work; add --replace to overwrite them.
 *
 * Pictures: the story and show pictures in public/ are uploaded from this computer; the few from
 * Unsplash are fetched from Unsplash at 1920 px.
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, '.sanity-import', 'rbac-news.ndjson')

const readJson = (root, name) => JSON.parse(fs.readFileSync(path.join(root, 'src', 'content', 'seed', name), 'utf8'))

const slug = (current) => ({ _type: 'slug', current })
const ref = (id) => ({ _type: 'reference', _ref: id })
const authorId = (authorSlug) => `author-${authorSlug}`
const tagId = (tagSlug) => `tag-${tagSlug}`

/** Leaves out fields with no value, as an editor's empty field is left out. */
function compact(object) {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== null && value !== undefined && value !== ''))
}

/** The address Sanity's importer uploads a picture from. */
function imageSource(root, url) {
  if (url.startsWith('/')) {
    const file = path.join(root, 'public', ...url.split('/').filter(Boolean))
    if (!fs.existsSync(file)) throw new Error(`Picture not found: public${url}`)
    return `image@${pathToFileURL(file).href}`
  }
  const remote = new URL(url)
  if (remote.protocol !== 'https:') throw new Error(`Picture address is not https: ${url}`)
  if (remote.hostname === 'images.unsplash.com') {
    // The original can be very large; the site never shows more than 1920 px.
    remote.searchParams.set('w', '1920')
    remote.searchParams.set('q', '80')
    remote.searchParams.set('fm', 'jpg')
  }
  return `image@${remote.href}`
}

const minutesAgo = (now, minutes) => new Date(now.getTime() - minutes * 60000).toISOString()

/** Every document to import, in the shapes of the Studio schema (src/sanity/schemaTypes). */
export function buildDocuments(root = ROOT, now = new Date()) {
  const authors = readJson(root, 'authors.json')
  const tags = readJson(root, 'tags.json')
  const articles = readJson(root, 'articles.json')
  const programs = readJson(root, 'programs.json')
  const live = readJson(root, 'live.json')
  const site = readJson(root, 'site.json')
  const docs = []

  for (const author of authors) {
    docs.push(
      compact({
        _id: authorId(author.slug),
        _type: 'author',
        name: author.name,
        slug: slug(author.slug),
        role: author.role,
        bio: author.bio,
        avatar: author.avatar?.url ? { _type: 'image', _sanityAsset: imageSource(root, author.avatar.url), alt: author.avatar.alt || author.name } : null,
        socials: (author.socials ?? []).map((social, i) => ({ _key: `social-${i}`, _type: 'social', platform: social.platform, url: social.url })),
      }),
    )
  }

  for (const tag of tags) docs.push({ _id: tagId(tag.slug), _type: 'tag', name: tag.name, slug: slug(tag.slug) })

  for (const article of articles) {
    const hero = article.heroImage
    docs.push(
      compact({
        _id: article._id,
        _type: 'article',
        title: article.title,
        slug: slug(article.slug),
        section: article.section,
        kicker: article.kicker,
        dek: article.dek,
        heroImage: hero?.url
          ? compact({ _type: 'heroImage', _sanityAsset: imageSource(root, hero.url), alt: hero.alt, caption: hero.caption, credit: hero.credit, aspect: hero.crop || '16:9' })
          : null,
        body: article.body,
        author: ref(authorId(article.author)),
        tags: article.tags.length ? article.tags.map((t) => ({ _key: t, ...ref(tagId(t)) })) : null,
        // Already on the site: published, at the time the official site gives.
        status: 'published',
        publishedAt: article.publishedAt ?? minutesAgo(now, article.publishedMinutesAgo ?? 0),
        updatedAt: article.updatedMinutesAgo != null ? minutesAgo(now, article.updatedMinutesAgo) : null,
        dateOnly: article.dateOnly || null,
        sourceUrl: article.sourceUrl,
        videoSeconds: article.videoSeconds,
        type: article.type === 'liveblog' ? 'liveblog' : 'standard',
        liveUpdates: article.liveUpdates?.map((u) =>
          compact({ _key: u._key, _type: 'liveUpdate', time: minutesAgo(now, u.minutesAgo), title: u.title, body: u.body, pinned: u.pinned || null }),
        ),
        breaking: Boolean(article.breaking),
        top5: Boolean(article.top5),
        featured: Boolean(article.featured),
        documentary: Boolean(article.documentary),
      }),
    )
  }

  for (const program of programs) {
    docs.push(
      compact({
        _id: program._id,
        _type: 'program',
        title: program.title,
        slug: slug(program.slug),
        host: program.host ? ref(authorId(program.host)) : null,
        hostName: program.host ? null : program.hostName,
        coverArt: program.coverArt?.url ? { _type: 'image', _sanityAsset: imageSource(root, program.coverArt.url), alt: program.coverArt.alt || program.title } : null,
        description: program.description,
        schedule: program.schedule.map((s) => ({ _key: `${s.day}-${s.start.replace(':', '')}`, _type: 'slot', day: s.day, start: s.start, end: s.end })),
        streamUrl: program.streamUrl,
        episodes: program.episodes.map((e) =>
          compact({
            _key: e._key,
            _type: 'episode',
            title: e.title,
            date: e.date ?? minutesAgo(now, (e.daysAgo ?? 0) * 1440).slice(0, 10),
            videoId: e.videoId,
            audioUrl: e.audioUrl,
            duration: e.duration,
            description: e.description,
          }),
        ),
      }),
    )
  }

  docs.push(
    compact({
      _id: 'liveStatus',
      _type: 'liveStatus',
      isLive: Boolean(live.isLive),
      youtubeUrl: live.youtubeUrl,
      youtubeChannelId: live.youtubeChannelId,
      title: live.title,
      nextProgram: live.nextProgram ? ref(programs.find((p) => p.slug === live.nextProgram)?._id) : null,
      lastStreamUrl: live.lastStreamUrl,
    }),
  )

  // Only the fields the Studio edits; the company's legal name, founding date and own words
  // always come from the built-in content.
  docs.push(
    compact({
      _id: 'siteSettings',
      _type: 'siteSettings',
      siteName: site.siteName,
      tagline: site.tagline,
      description: site.description,
      email: site.email,
      phone: site.phone,
      address: site.address,
      socials: site.socials?.map((social, i) => ({ _key: `social-${i}`, _type: 'social', platform: social.platform, url: social.url })),
      ticker: site.ticker ? { labels: site.ticker.labels ?? [], items: site.ticker.items ?? [] } : null,
      packages: site.packages?.length
        ? site.packages.map((p, i) => compact({ _key: `package-${i}`, _type: 'package', name: p.name, price: p.price, audience: p.audience, includes: p.includes, highlight: Boolean(p.highlight) }))
        : null,
      audienceStats: site.audienceStats?.length
        ? site.audienceStats.map((s, i) => compact({ _key: `stat-${i}`, _type: 'stat', label: s.label, value: s.value, note: s.note }))
        : null,
    }),
  )

  return docs
}

function main() {
  const args = process.argv.slice(2)
  const envFile = path.join(ROOT, '.env.local')
  if (!process.env.NEXT_PUBLIC_SANITY_PROJECT_ID && fs.existsSync(envFile)) process.loadEnvFile(envFile)

  const docs = buildDocuments()
  fs.mkdirSync(path.dirname(OUT), { recursive: true })
  fs.writeFileSync(OUT, docs.map((doc) => JSON.stringify(doc)).join('\n') + '\n')
  const count = (type) => docs.filter((doc) => doc._type === type).length
  console.log(
    `Wrote ${path.relative(ROOT, OUT)}: ${count('article')} articles, ${count('author')} author(s), ${count('tag')} tags, ${count('program')} programs, live status and site settings.`,
  )

  if (!args.includes('--import')) {
    console.log('To import it: node scripts/sanity-import.mjs --import   (after npx sanity login)')
    return
  }
  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production'
  if (!projectId) {
    console.error('Set NEXT_PUBLIC_SANITY_PROJECT_ID (in .env.local) to the Sanity project to import into.')
    process.exit(1)
  }
  console.log(`Importing into project ${projectId}, dataset ${dataset}…`)
  const mode = args.includes('--replace') ? '--replace' : '--missing'
  const result = spawnSync('npx', ['sanity', 'dataset', 'import', OUT, dataset, mode], {
    cwd: ROOT,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, NEXT_PUBLIC_SANITY_PROJECT_ID: projectId, NEXT_PUBLIC_SANITY_DATASET: dataset },
  })
  process.exit(result.status ?? 1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main()
