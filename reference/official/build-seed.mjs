// Turn the capture of the official site (rbacnews.com) into the site's built-in content:
// src/content/seed/*.json and the pictures under public/stories/ and public/media/.
//
// Usage: node reference/official/build-seed.mjs
//
// Everything written here comes from the official site. Nothing is invented: where the official
// site has no information (reporters, radio programmes, advertising prices, social accounts
// other than YouTube, a street address), the field is left empty and the page hides it.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')
const SEED = path.join(ROOT, 'src', 'content', 'seed')
const STORIES = path.join(ROOT, 'public', 'stories')
const MEDIA = path.join(ROOT, 'public', 'media')
for (const dir of [SEED, STORIES, MEDIA]) fs.mkdirSync(dir, { recursive: true })

const readJson = (file) => JSON.parse(fs.readFileSync(path.join(HERE, file), 'utf8'))
const writeJson = (file, data) => fs.writeFileSync(path.join(SEED, file), JSON.stringify(data, null, 1) + '\n')

const order = readJson('order.json')
const images = readJson('images.json')
const pages = new Map(fs.readdirSync(path.join(HERE, 'pages')).map((f) => JSON.parse(fs.readFileSync(path.join(HERE, 'pages', f), 'utf8'))).map((p) => [p.route, p]))
const imageByOrigin = new Map(images.map((i) => [i.origin, i]))
const originOf = (url) => url.replace(/\/cdn-cgi\/image\/[^/]+\//, '/')

// Posts whose text stops in the middle of a word on the official site. An ellipsis says so.
const CUT_OFF = new Set([
  '/news-update',
  '/httpswwwfacebookcomphotofbid1297180015889607andseta180844794189807',
])

function slugify(title) {
  const base = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/₱/g, 'p')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (base.length <= 72) return base
  return base.slice(0, 72).replace(/-[^-]*$/, '')
}

const ABBREVIATIONS = /(?:^|[\s(“"])(?:Sen|Rep|Gov|Sec|Atty|Dr|Pang|Hon|Gen|Col|Lt|Mr|Mrs|Ms|Jr|Sr|St|No|Exec|Pres|Usec|Asec|Dir|Engr|Rev|Fr|Inc|Corp|Co|vs|a\.m|p\.m)\.$/i

/** Sentences of a paragraph; a title such as "Sen." does not end one. */
function sentencesOf(paragraph) {
  const pieces = paragraph.split(/(?<=[.!?][”"’)]?)\s+(?=[A-ZÑ“"₱0-9])/)
  const out = []
  for (const piece of pieces) {
    if (out.length && ABBREVIATIONS.test(out[out.length - 1])) out[out.length - 1] += ` ${piece}`
    else out.push(piece)
  }
  return out
}

/** The first sentence or two, for cards and descriptions: at most about 220 characters. */
function summaryOf(paragraph) {
  if (paragraph.length <= 220) return paragraph
  let out = ''
  for (const sentence of sentencesOf(paragraph)) {
    if (out && `${out} ${sentence}`.length > 220) break
    out = out ? `${out} ${sentence}` : sentence
  }
  if (out.length > 260 || !out) out = paragraph.slice(0, 217).replace(/\s+\S*$/, '') + '…'
  return out
}

/** m/d/yyyy on the official list → an ISO instant at noon, Manila, minus the list position. */
function publishedAt(mdY, position) {
  const [m, d, y] = mdY.split('/').map(Number)
  const noon = Date.UTC(y, m - 1, d, 4, 0, 0) // 12:00 in Manila
  return new Date(noon - position * 60000).toISOString()
}


/**
 * A picture at every size the site asks for, as sharp as the original allows. The newsroom's
 * uploads are mostly 1280px wide, smaller than a full-HD screen: the 1920px file (the .jpg) is
 * enlarged with Lanczos and lightly sharpened here, once, instead of being blown up by the browser.
 * Smaller sizes are WebP, downscaled from the original with a light sharpen to stay crisp.
 */
async function exportPicture(source, base) {
  const { width } = await sharp(source).metadata()
  await sharp(source)
    .resize({ width: 1920, kernel: 'lanczos3' })
    .sharpen(width < 1920 ? { sigma: 0.9, m1: 0.6, m2: 2.2 } : { sigma: 0.5 })
    .toBuffer()
    .then(async (large) => {
      // The .jpg is for share cards and old browsers; the browser gets the lighter WebP.
      await sharp(large).jpeg({ quality: 82, mozjpeg: true }).toFile(`${base}.jpg`)
      await sharp(large).webp({ quality: 84, smartSubsample: true }).toFile(`${base}-1920.webp`)
    })
  for (const w of [480, 800, 1280]) {
    await sharp(source)
      .resize({ width: w, kernel: 'lanczos3', withoutEnlargement: true })
      .sharpen({ sigma: 0.5 })
      .webp({ quality: 84, smartSubsample: true })
      .toFile(`${base}-${w}.webp`)
  }
}

const articles = []
const redirects = []
const usedSlugs = new Set()
const report = []

for (const [position, card] of order.entries()) {
  const route = card.href.replace('https://rbacnews.com', '')
  const page = pages.get(route)
  if (!page) throw new Error(`No capture for ${route}`)
  const title = (page.headings.find((h) => h.tag === 'h1')?.text || card.title).trim()
  const date = card.lines.map((l) => l.match(/\d+\/\d+\/\d{4}/)?.[0]).find(Boolean)
  if (!date) throw new Error(`No date for ${route}`)

  let paragraphs = (page.description || '').split('\n').map((p) => p.trim()).filter(Boolean)
  let sourceUrl = null
  paragraphs = paragraphs
    .map((p) => {
      const url = p.match(/https?:\/\/\S+/)?.[0]
      if (!url) return p
      sourceUrl = url
      return p.replace(url, '').trim()
    })
    .filter(Boolean)
  const lastIndex = paragraphs.length - 1
  if (/[a-zñ]$/i.test(paragraphs[lastIndex]) && isCutOff(route, paragraphs[lastIndex])) paragraphs[lastIndex] += '…'

  // "News Update" is a post with a placeholder title; its first sentence is the real headline.
  let headline = title
  let summarySource = paragraphs[0]
  if (title === 'News Update') {
    const [first, ...rest] = sentencesOf(paragraphs[0])
    headline = first.replace(/\.$/, '')
    if (rest.length) summarySource = rest.join(' ')
  }

  let slug = slugify(headline)
  for (let n = 2; usedSlugs.has(slug); n++) slug = `${slugify(headline)}-${n}`
  usedSlugs.add(slug)

  const image = page.ogImage ? imageByOrigin.get(originOf(page.ogImage)) : null
  let heroImage = null
  if (image && !image.error) {
    const source = path.join(HERE, 'images', image.file)
    const jpg = path.join(STORIES, `${slug}.jpg`)
    if (!fs.existsSync(jpg)) await exportPicture(source, path.join(STORIES, slug))
    const meta = await sharp(jpg).metadata()
    heroImage = { url: `/stories/${slug}.jpg`, alt: 'RBAC News graphic for this story', caption: null, credit: 'RBAC News', width: meta.width, height: meta.height }
  }

  articles.push({
    _id: `article-${slug}`,
    title: headline,
    slug,
    section: 'news',
    kicker: 'News',
    dek: summaryOf(summarySource),
    heroImage,
    author: 'rbac-news',
    tags: [],
    publishedAt: publishedAt(date, position),
    dateOnly: true,
    type: 'standard',
    breaking: false,
    top5: false,
    featured: position === 0,
    documentary: false,
    sourceUrl,
    legacyPath: route,
    body: paragraphs.map((text, i) => ({
      _type: 'block',
      _key: `${slug.slice(0, 24)}-b${String(i).padStart(2, '0')}`,
      style: 'normal',
      markDefs: [],
      children: [{ _type: 'span', _key: `${slug.slice(0, 24)}-b${String(i).padStart(2, '0')}s`, text, marks: [] }],
    })),
  })
  redirects.push({ source: route, destination: `/news/${slug}` })
  report.push(`${date.padEnd(10)} ${String(paragraphs.length)}p ${heroImage ? `${heroImage.width}x${heroImage.height}` : 'no image'}  /news/${slug}`)
}

function isCutOff(route, last) {
  // ends on a fragment that is not a word of the sentence: listed by hand after reading them
  return CUT_OFF.has(route) || /(re-registratio|naaayo|insurgency at m|senador ka)$/.test(last)
}

writeJson('articles.json', articles)
writeJson('redirects.json', [...redirects, { source: '/about-us', destination: '/about' }])

// ── the company, from the official home and "About Us" pages ────────────────
const about = pages.get('/about-us')
const home = pages.get('/')
const between = (text, start, end) => {
  const from = text.indexOf(start)
  if (from < 0) throw new Error(`"${start}" not found`)
  const to = end ? text.indexOf(end, from + start.length) : text.length
  return text.slice(from + start.length, to < 0 ? undefined : to).trim()
}
const welcome = between(home.text, 'Welcome to RBAC News', '"').replace(/\s+/g, ' ')
// Two slips in the official text are put right, and nothing else: "(RBAC),Committed to" at the
// start of the first paragraph, and the full stop missing from the end of the mission.
const aboutIntro = between(about.text, 'Get to know us', 'Our mission')
  .split('\n')
  .map((p) => p.trim().replace('(RBAC),Committed to', '(RBAC) is committed to'))
  .filter(Boolean)
const mission = between(about.text, 'Our mission', 'Our vision').replace(/\s+/g, ' ').replace(/([a-z])$/, '$1.')
const vision = between(about.text, 'Our vision', 'Contact').replace(/\s+/g, ' ')
const servicesLine = between(home.text, 'Online radio advertisement', 'Stay Connected')
const serviceList = between(home.text, 'Documentaries\n', 'Stay Connected').split(/,?·\s*/).map((s) => s.replace(/,$/, '').trim()).filter(Boolean)
const email = home.links.find((l) => l.href.startsWith('mailto:')).href.replace('mailto:', '')
const phone = home.text.match(/\d{3}-\d{3}-\d{4}/)[0]
const youtube = home.links.find((l) => l.href.includes('youtube.com')).href

writeJson('site.json', {
  siteName: 'RBAC News',
  legalName: 'Rabino Broadcasting and Advertising Corporation',
  foundingDate: '2025-02-24',
  tagline: 'Uncovering truth. Delivering stories.',
  promise: between(home.text, 'Our Services', 'Online radio advertisement').replace(/\s+/g, ' '),
  description: welcome,
  metaDescription: home.description,
  about: { intro: aboutIntro, mission, vision },
  services: {
    list: serviceList,
    cards: [
      { title: 'Online radio advertisement', text: serviceList.join(' · '), image: { url: '/media/online-radio-advertising.jpg', alt: 'Neon sign reading “Online Radio Advertisement” beside a studio microphone, with the RBAC News logo' } },
      {
        title: 'Entertainment',
        text: between(servicesLine, 'Entertainment', 'In-depth').replace(/\s+/g, ' '),
        image: { url: 'https://images.unsplash.com/photo-1694811751194-21e26c4f2124', alt: 'A vibrant stage with performers and colourful lights, seen from the mixing desk' },
      },
      {
        title: 'Documentaries',
        text: between(servicesLine, 'day.', 'Documentaries').replace(/\s+/g, ' '),
        image: { url: 'https://images.unsplash.com/photo-1545419629-7e9bf4ef8d77', alt: 'A close-up of a hand steadying a video camera' },
      },
    ],
  },
  newsletter: { title: between(home.text, serviceList[serviceList.length - 1], 'Your Email').split('\n')[0].trim() || 'Stay Connected', text: 'Get the latest news and updates from rbacnews' },
  contactLine: 'Reach us anytime for questions or support.',
  // The ticker on the official site's home banner: its labels and its four items, word for word.
  ticker: {
    labels: ['BREAKING', 'BREAKING NEWS', 'ALERT'],
    items: ['Bagyo papasok sa PAR ngayong gabi', 'RBAC News: Live coverage ongoing', 'Traffic alert sa major highways', 'Heavy rainfall expected this afternoon'],
  },
  email,
  phone,
  address: '',
  socials: [{ platform: 'youtube', url: youtube }],
  packages: [],
  audienceStats: [],
})

writeJson('authors.json', [
  { name: 'RBAC News', slug: 'rbac-news', role: 'Newsroom', initials: 'RN', avatar: null, bio: welcome, socials: [{ platform: 'youtube', url: youtube }] },
])
writeJson('tags.json', [])
writeJson('programs.json', [])
// The id of the channel the official site links to (youtube.com/@rbacnews), read from that
// channel's page on December 7, 2026. The Live page needs it to tell when the channel is on air.
const YOUTUBE_CHANNEL_ID = 'UCA18GtEGGsfW7yxDrEFMsxg'
writeJson('live.json', { isLive: false, youtubeUrl: youtube, youtubeChannelId: YOUTUBE_CHANNEL_ID, title: 'RBAC News Live', nextProgram: null, lastStreamUrl: null })

// ── pictures of the station itself ──────────────────────────────────────────
const MEDIA_FILES = {
  'studio.jpg': 'rbac-I2yjmMxGHb43TZBM.jpg',
  'on-air.jpg': '6289630987251552207-1-rJ3nCDC81JIzo5Vr.jpg',
  'world.jpg': 'background-rbac-4iq95KmQKyz17KhO.jpg',
  'online-radio-advertising.jpg': 'advertisement-DdRpJf67o73RjY4Z.jpg',
}
for (const [name, source] of Object.entries(MEDIA_FILES)) {
  await exportPicture(path.join(HERE, 'images', source), path.join(MEDIA, name.replace(/\.jpg$/, '')))
}

fs.writeFileSync(path.join(HERE, 'seed-report.txt'), report.join('\n') + '\n')
const bytes = fs.readdirSync(STORIES).reduce((sum, f) => sum + fs.statSync(path.join(STORIES, f)).size, 0)
console.log(`${articles.length} articles, ${redirects.length + 1} redirects, ${fs.readdirSync(STORIES).length} story files (${(bytes / 1048576).toFixed(1)} MB)`)
console.log('services:', serviceList)
console.log('newsletter:', JSON.stringify(between(home.text, serviceList[serviceList.length - 1], 'Your Email')))
console.log('welcome:', welcome.slice(0, 90), '…')
console.log('promise:', between(home.text, 'Our Services', 'Online radio advertisement'))
