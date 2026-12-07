// Screenshot the rebuild and pixel-diff it against the reference capture of the live site.
//
// Usage:
//   node tests/visual/compare.mjs [template ...] [--widths=390,768,1440] [--base=http://localhost:3100] [--json=out.json]
//
// Templates are the names in reference/index.json ("home", "article", "section", ...); with no
// names, every template is compared. The site must run with the clock frozen at the reference
// time (for a production build, set the variable for the build as well as the server):
//   NEXT_PUBLIC_RBAC_FIXED_NOW=2026-12-07T05:47:15.445Z npx next dev -p 3100
//
// Screenshots follow the capture procedure (reference/capture.mjs): fresh context per width,
// networkidle, smooth scrolling off, fonts ready, scroll to the end and back, focus cleared,
// 500 ms settle, full page. Timestamps, the
// breaking-news marquee and anything marked [data-visual-mask] are blanked in both images, since
// they move with the clock. Diff images go to tests/visual/__diff__/.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const REF = path.join(ROOT, 'reference')
const OUT = path.join(ROOT, 'tests', 'visual', '__diff__')
fs.mkdirSync(OUT, { recursive: true })

const args = process.argv.slice(2)
const flag = (name, fallback) => (args.find((a) => a.startsWith(`--${name}=`)) || '').split('=')[1] || fallback
const widths = flag('widths', '390,768,1440').split(',').map(Number)
const base = flag('base', 'http://localhost:3100')
const jsonOut = flag('json', '')
const index = JSON.parse(fs.readFileSync(path.join(REF, 'index.json'), 'utf8'))
const names = args.filter((a) => !a.startsWith('--'))
const templates = Object.entries(index.templates).filter(([name, route]) => route && (!names.length || names.includes(name)))

const MASK_SELECTORS = ['time', '.marquee', '[data-visual-mask]']
// Extra regions that change with the real clock on the live site, per template, from every
// JSON file in tests/visual/masks/: { "home": ["#live-band-countdown"] }. Keep them few.
const MASKS_DIR = path.join(ROOT, 'tests', 'visual', 'masks')
const extraMasks = {}
for (const file of fs.existsSync(MASKS_DIR) ? fs.readdirSync(MASKS_DIR).filter((f) => f.endsWith('.json')) : []) {
  for (const [template, selectors] of Object.entries(JSON.parse(fs.readFileSync(path.join(MASKS_DIR, file), 'utf8')))) {
    extraMasks[template] = [...(extraMasks[template] || []), ...selectors]
  }
}

async function shoot(browser, route, width, selectors) {
  const mobile = width === 390
  const context = await browser.newContext({
    viewport: { width, height: mobile ? 844 : 900 },
    deviceScaleFactor: 1,
    isMobile: mobile,
    hasTouch: mobile,
    locale: 'en-PH',
    timezoneId: 'Asia/Manila',
  })
  // The preloader only shows on the first page of a visit; the reference was taken after it left.
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem('rbac:preloaded', '1')
    } catch {}
  })
  const page = await context.newPage()
  await page.goto(base + route, { waitUntil: 'networkidle', timeout: 120000 })
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' })
  await page.evaluate(async () => {
    await document.fonts.ready
    for (let y = 0; y < document.documentElement.scrollHeight; y += 700) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 100))
    }
    window.scrollTo(0, 0)
  })
  await page.waitForFunction(() => window.scrollY === 0)
  await page.evaluate(() => (document.activeElement)?.blur?.())
  await page.waitForTimeout(500)
  const boxes = await page.evaluate((selectors) => {
    const out = []
    for (const el of document.querySelectorAll(selectors.join(','))) {
      const r = el.getBoundingClientRect()
      if (r.width && r.height) out.push({ x: Math.floor(r.left), y: Math.floor(r.top + window.scrollY), w: Math.ceil(r.width) + 2, h: Math.ceil(r.height) + 2 })
    }
    return out
  }, selectors)
  const buffer = await page.screenshot({ fullPage: true })
  await context.close()
  return { png: PNG.sync.read(buffer), boxes }
}

function paint(png, boxes) {
  for (const b of boxes) {
    for (let y = Math.max(0, b.y); y < Math.min(png.height, b.y + b.h); y++) {
      for (let x = Math.max(0, b.x); x < Math.min(png.width, b.x + b.w); x++) {
        const i = (png.width * y + x) << 2
        png.data[i] = 128
        png.data[i + 1] = 128
        png.data[i + 2] = 128
        png.data[i + 3] = 255
      }
    }
  }
}

function crop(png, width, height) {
  const out = new PNG({ width, height })
  for (let y = 0; y < height; y++) png.data.copy(out.data, y * width * 4, y * png.width * 4, y * png.width * 4 + width * 4)
  return out
}

const browser = await chromium.launch({ channel: 'chrome' })
const results = []
for (const [name, route] of templates) {
  for (const width of widths) {
    const refPath = path.join(REF, 'screens', `${name}@${width}.png`)
    if (!fs.existsSync(refPath)) continue
    const ref = PNG.sync.read(fs.readFileSync(refPath))
    let shot
    try {
      shot = await shoot(browser, route, width, [...MASK_SELECTORS, ...(extraMasks[name] || [])])
    } catch (e) {
      results.push({ name, width, error: String(e.message || e).slice(0, 120) })
      continue
    }
    const w = Math.min(ref.width, shot.png.width)
    const h = Math.min(ref.height, shot.png.height)
    const a = crop(ref, w, h)
    const b = crop(shot.png, w, h)
    paint(a, shot.boxes)
    paint(b, shot.boxes)
    const diff = new PNG({ width: w, height: h })
    const mismatched = pixelmatch(a.data, b.data, diff.data, w, h, { threshold: 0.1, includeAA: false })
    fs.writeFileSync(path.join(OUT, `${name}@${width}.diff.png`), PNG.sync.write(diff))
    fs.writeFileSync(path.join(OUT, `${name}@${width}.rebuild.png`), PNG.sync.write(shot.png))
    results.push({ name, width, diff: mismatched / (w * h), refHeight: ref.height, height: shot.png.height })
  }
}
await browser.close()

const pad = (s, n) => String(s).padEnd(n)
console.log(pad('template', 24) + pad('width', 7) + pad('diff %', 9) + pad('height ref/new', 18) + 'result')
for (const r of results) {
  if (r.error) {
    console.log(pad(r.name, 24) + pad(r.width, 7) + 'ERROR ' + r.error)
    continue
  }
  const pass = r.diff <= 0.02 && r.refHeight === r.height
  console.log(pad(r.name, 24) + pad(r.width, 7) + pad((r.diff * 100).toFixed(2), 9) + pad(`${r.refHeight}/${r.height}`, 18) + (pass ? 'pass' : 'FAIL'))
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(results, null, 1))
