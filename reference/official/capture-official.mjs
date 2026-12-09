// Read-only capture of the client's official site, https://rbacnews.com (a Hostinger builder site).
// GET requests only, one page at a time, every URL from its own sitemap.xml.
//
// Usage: node reference/official/capture-official.mjs [--only=news,about-us] [--shots=all|main|none]
//
// Per page it writes pages/<slug>.json (title, meta, headings, text, images, links, and for the
// main pages the colours and fonts in use), html/<slug>.html, and screens/<slug>@<width>.png.
import { chromium } from 'playwright-core'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ORIGIN = 'https://rbacnews.com'
const args = process.argv.slice(2)
const flag = (name, fallback) => (args.find((a) => a.startsWith(`--${name}=`)) || '').split('=')[1] || fallback
const only = flag('only', '').split(',').filter(Boolean)
const shots = flag('shots', 'main')
for (const dir of ['pages', 'html', 'screens']) fs.mkdirSync(path.join(HERE, dir), { recursive: true })

const MAIN = ['/', '/news', '/news-update', '/about-us', '/entertainment', '/sports']
const sitemap = fs.readFileSync(path.join(HERE, 'sitemap.xml'), 'utf8')
let urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(ORIGIN, '') || '/')
urls = [...MAIN, ...urls.filter((u) => !MAIN.includes(u))]

function slugOf(route) {
  if (route === '/') return 'home'
  const clean = route.replace(/^\/+/, '').replace(/[^a-z0-9-]+/gi, '-').replace(/^-+|-+$/g, '')
  if (clean.length <= 70) return clean
  return `${clean.slice(0, 60)}-${crypto.createHash('sha1').update(route).digest('hex').slice(0, 8)}`
}
if (only.length) urls = urls.filter((u) => only.includes(slugOf(u)))

const browser = await chromium.launch({ channel: 'chrome' })

async function settle(page) {
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' }).catch(() => {})
  await page.evaluate(async () => {
    await document.fonts.ready
    const step = Math.max(400, window.innerHeight - 100)
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 120))
    }
    window.scrollTo(0, 0)
  })
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(400)
}

function extract(withStyles) {
  const text = (el) => (el?.innerText || el?.textContent || '').replace(/\s+\n/g, '\n').trim()
  const meta = (sel, attr = 'content') => document.querySelector(sel)?.getAttribute(attr) || null
  const out = {
    title: document.title,
    description: meta('meta[name="description"]'),
    ogTitle: meta('meta[property="og:title"]'),
    ogImage: meta('meta[property="og:image"]'),
    canonical: meta('link[rel="canonical"]', 'href'),
    lang: document.documentElement.lang || null,
    headings: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => ({ tag: h.tagName.toLowerCase(), text: text(h) })).filter((h) => h.text),
    text: text(document.body),
    images: [...document.querySelectorAll('img')].map((img) => {
      const box = img.getBoundingClientRect()
      return { src: img.currentSrc || img.src, alt: img.alt || '', natural: [img.naturalWidth, img.naturalHeight], box: [Math.round(box.width), Math.round(box.height)] }
    }).filter((i) => i.src),
    backgrounds: [...document.querySelectorAll('*')].map((el) => getComputedStyle(el).backgroundImage).filter((v) => v && v.includes('url(')).filter((v, i, a) => a.indexOf(v) === i),
    links: [...document.querySelectorAll('a[href]')].map((a) => ({ href: a.href, text: text(a).slice(0, 140) })).filter((l, i, a) => a.findIndex((m) => m.href === l.href && m.text === l.text) === i),
    iframes: [...document.querySelectorAll('iframe')].map((f) => f.src).filter(Boolean),
    jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent),
    height: document.documentElement.scrollHeight,
  }
  if (withStyles) {
    const tally = (map, key, weight) => map.set(key, (map.get(key) || 0) + weight)
    const bg = new Map(), fg = new Map(), border = new Map(), fonts = new Map()
    const samples = []
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el)
      const box = el.getBoundingClientRect()
      const area = Math.max(0, box.width) * Math.max(0, box.height)
      if (!area || cs.visibility === 'hidden' || cs.display === 'none') continue
      if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)') tally(bg, cs.backgroundColor, area)
      const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ')
      if (own) {
        tally(fg, cs.color, own.length)
        tally(fonts, `${cs.fontFamily} | ${cs.fontSize} | ${cs.fontWeight} | lh ${cs.lineHeight} | ls ${cs.letterSpacing} | ${cs.textTransform}`, own.length)
        if (samples.length < 400) samples.push({ tag: el.tagName.toLowerCase(), text: own.slice(0, 80), color: cs.color, font: cs.fontFamily, size: cs.fontSize, weight: cs.fontWeight, transform: cs.textTransform, bg: cs.backgroundColor })
      }
      if (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none') tally(border, cs.borderTopColor, box.width)
    }
    const top = (map, n = 14) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([value, weight]) => ({ value, weight: Math.round(weight) }))
    const rootVars = {}
    for (const sheet of document.styleSheets) {
      let rules
      try { rules = sheet.cssRules } catch { continue }
      for (const rule of rules) {
        if (rule.style && /^(:root|html|body)/.test(rule.selectorText || '')) {
          for (const name of rule.style) if (name.startsWith('--')) rootVars[name] = rule.style.getPropertyValue(name).trim()
        }
      }
    }
    out.styles = {
      body: { background: getComputedStyle(document.body).backgroundColor, color: getComputedStyle(document.body).color, font: getComputedStyle(document.body).fontFamily },
      backgrounds: top(bg), text: top(fg), borders: top(border), fonts: top(fonts, 24), rootVars, samples,
      buttons: [...document.querySelectorAll('a,button')].map((el) => {
        const cs = getComputedStyle(el)
        return { text: text(el).slice(0, 50), bg: cs.backgroundColor, color: cs.color, radius: cs.borderRadius, border: `${cs.borderTopWidth} ${cs.borderTopColor}`, padding: cs.padding, font: `${cs.fontSize}/${cs.fontWeight}` }
      }).filter((b) => b.text && b.bg !== 'rgba(0, 0, 0, 0)').slice(0, 40),
    }
  }
  return out
}

const index = []
for (const route of urls) {
  const slug = slugOf(route)
  const isMain = MAIN.includes(route)
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'en-PH', timezoneId: 'Asia/Manila' })
  const page = await context.newPage()
  try {
    const response = await page.goto(ORIGIN + route, { waitUntil: 'domcontentloaded', timeout: 45000 })
    await settle(page)
    const status = response?.status() ?? 0
    const data = await page.evaluate(extract, isMain)
    fs.writeFileSync(path.join(HERE, 'html', `${slug}.html`), await page.content())
    fs.writeFileSync(path.join(HERE, 'pages', `${slug}.json`), JSON.stringify({ route, status, ...data }, null, 1))
    const wantShot = shots === 'all' || (shots === 'main' && isMain)
    if (wantShot) {
      await page.screenshot({ path: path.join(HERE, 'screens', `${slug}@1440.png`), fullPage: true })
      const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'en-PH', timezoneId: 'Asia/Manila' })
      const p2 = await phone.newPage()
      await p2.goto(ORIGIN + route, { waitUntil: 'domcontentloaded', timeout: 45000 })
      await settle(p2)
      await p2.screenshot({ path: path.join(HERE, 'screens', `${slug}@390.png`), fullPage: true })
      await phone.close()
    }
    index.push({ route, slug, status, title: data.title, words: data.text.split(/\s+/).length, images: data.images.length })
    console.log(String(status).padEnd(4), slug.padEnd(72), `${data.text.split(/\s+/).length} words, ${data.images.length} images`)
  } catch (error) {
    index.push({ route, slug, error: String(error).slice(0, 200) })
    console.log('ERR ', slug, String(error).slice(0, 160))
  }
  await context.close()
  await new Promise((r) => setTimeout(r, 500))
}
await browser.close()
if (!only.length) fs.writeFileSync(path.join(HERE, 'index.json'), JSON.stringify(index, null, 1))
