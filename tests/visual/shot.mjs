// Screenshot one page of the running site, to look at a design.
//
// Usage: node tests/visual/shot.mjs <route> <width> [--out=file.jpg] [--scale=0.5] [--clip=y,height] [--base=http://localhost:3100]
//
// Full page by default; --clip takes a slice in CSS pixels. Writes a JPEG and prints its path
// and the page height.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const [route = '/', widthArg = '1440', ...rest] = process.argv.slice(2)
const flag = (name, fallback) => (rest.find((a) => a.startsWith(`--${name}=`)) || '').split('=')[1] || fallback
const width = Number(widthArg)
const scale = Number(flag('scale', width > 800 ? '0.5' : '1'))
const base = flag('base', 'http://localhost:3100')
const outDir = path.join(ROOT, 'tests', 'visual', '__diff__')
fs.mkdirSync(outDir, { recursive: true })
const name = (route === '/' ? 'home' : route.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-')).slice(0, 60)
const out = flag('out', path.join(outDir, `shot-${name}@${width}.jpg`))

const browser = await chromium.launch({ channel: 'chrome' })
const mobile = width <= 430
const context = await browser.newContext({ viewport: { width, height: mobile ? 844 : 900 }, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile, locale: 'en-PH', timezoneId: 'Asia/Manila' })
const page = await context.newPage()
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)))
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
await page.goto(base + route, { waitUntil: 'networkidle', timeout: 90000 })
await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' })
await page.evaluate(async () => {
  await document.fonts.ready
  for (let y = 0; y < document.documentElement.scrollHeight; y += 700) {
    window.scrollTo(0, y)
    await new Promise((r) => setTimeout(r, 80))
  }
  window.scrollTo(0, 0)
})
await page.waitForLoadState('networkidle').catch(() => {})
await page.waitForTimeout(400)
const height = await page.evaluate(() => document.documentElement.scrollHeight)
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
const clip = flag('clip', '')
if (clip) {
  const [y, h] = clip.split(',').map(Number)
  await page.screenshot({ path: out, type: 'jpeg', quality: 80, fullPage: true, clip: { x: 0, y, width, height: Math.min(h, height - y) } })
} else {
  await page.screenshot({ path: out, type: 'jpeg', quality: 78, fullPage: true })
}
await browser.close()
console.log(out, `| page ${width}x${height}`, overflow > 0 ? `| OVERFLOWS by ${overflow}px` : '', errors.length ? `| console errors: ${JSON.stringify(errors.slice(0, 3))}` : '')
