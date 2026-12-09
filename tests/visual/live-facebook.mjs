// Checks RBAC live on Facebook, in a real browser: while the site says a Facebook broadcast is on,
// the Live page, the home banner and the mini player show it in Facebook's player, like a YouTube
// stream; Facebook comes first when both are live; when it ends, the picture comes back.
// The site's answer (/api/live/facebook) is replaced inside the test browser only, with a public
// Facebook video, and the YouTube check is pointed at RBAC's channel (off air) or at a channel
// that broadcasts around the clock.
//
// Usage: node tests/visual/live-facebook.mjs [--base=http://localhost:3100]
import { chromium } from 'playwright-core'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '__diff__')
const base = (process.argv.find((a) => a.startsWith('--base=')) || '').split('=')[1] || 'http://localhost:3100'
const RBAC = 'UCA18GtEGGsfW7yxDrEFMsxg'
const ALWAYS_LIVE = 'UCNye-wNBqNL5ZzHSJj3l8Bg'
const FB_VIDEO = 'https://www.facebook.com/facebook/videos/10153231379946729/'
const FB_TITLE = 'RBAC News Live on Facebook (test)'
let failed = 0
const note = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`)
  if (!ok) failed++
}
const browser = await chromium.launch({ channel: 'chrome' })

async function newPage({ facebook = true, youtube = RBAC, size = { width: 1440, height: 900 } } = {}) {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 0.6 })
  const page = await context.newPage()
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(String(e).slice(0, 160)))
  page.facebook = facebook
  await page.route('**/api/live/facebook', (r) =>
    r.fulfill({ json: { live: page.facebook ? { href: FB_VIDEO, title: FB_TITLE } : null } }),
  )
  await page.route(/youtube-nocookie\.com\/embed\/live_stream/, (r) =>
    r.continue({ url: r.request().url().replace(/channel=[^&]+/, `channel=${youtube}`) }),
  )
  return page
}

const state = (page) =>
  page.evaluate(() => {
    const fb = [...document.querySelectorAll('iframe[src*="facebook.com/plugins/video.php"]')]
    const stage = document.querySelector('[data-live-stage]')?.getBoundingClientRect()
    const dock = document.querySelector('aside[aria-label^="Live now"]')
    const dot = document.querySelector('#site > header .btn-live .live-dot, #site > header a[href="/live"]:not(.group) .live-dot')
    return {
      facebookPlayers: fb.length,
      facebookHref: fb[0] ? new URL(fb[0].src).searchParams.get('href') : null,
      youtubePlayers: [...document.querySelectorAll('iframe[src*="youtube"]')].filter((f) => getComputedStyle(f.parentElement).opacity !== '0').length,
      heading: document.querySelector('main h1')?.textContent ?? null,
      chip: document.querySelector('main .chip')?.textContent?.trim() ?? null,
      button: (() => {
        const a = document.querySelector('main a.btn-live')
        return a ? { text: a.textContent.trim(), href: a.getAttribute('href') } : null
      })(),
      stage: stage ? { width: Math.round(stage.width), bottom: Math.round(stage.bottom) } : null,
      dock: dock ? { label: dock.getAttribute('aria-label'), facebook: Boolean(dock.querySelector('iframe[src*="facebook.com/plugins"]')), mark: dock.querySelector('iframe')?.dataset.mark ?? null, popOut: Boolean(dock.querySelector('button[aria-label^="Pop out"]')) } : null,
      headerLive: Boolean(dot && !dot.hasAttribute('data-idle')),
    }
  })

const go = async (page, href) => {
  await page.evaluate((h) => document.querySelector(`a[href="${h}"]`)?.click(), href)
  await page.waitForURL((url) => url.pathname === href, { timeout: 90_000 })
}

// 0. the site's own answer, with no Facebook broadcast set
{
  const response = await fetch(`${base}/api/live/facebook`)
  const body = await response.json()
  note(response.ok && body.live === null, `the site says nothing is live on Facebook when nothing is set (${JSON.stringify(body)})`)
}

// 1. the Live page shows the Facebook broadcast, full width, without scrolling
const page = await newPage()
await page.goto(`${base}/live`, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(6000)
let s = await state(page)
note(s.facebookPlayers === 1 && s.facebookHref === FB_VIDEO, `Live page: Facebook's player shows the broadcast (${s.facebookHref})`)
note(s.chip === 'Live now' && s.heading === FB_TITLE, `Live page: "Live now" and the broadcast's title (${s.heading})`)
note(s.stage?.width === 1440 && s.stage.bottom <= 900, `Live page: full width and on screen without scrolling (${JSON.stringify(s.stage)})`)
note(s.button?.text === 'Watch on Facebook' && s.button.href === FB_VIDEO, `Live page: the button opens the broadcast on Facebook (${JSON.stringify(s.button)})`)
note(s.headerLive, 'Live page: the masthead shows live')
await page.screenshot({ path: path.join(OUT, 'facebook-live-1440.jpg'), type: 'jpeg', quality: 80 })

// 2. other pages: it follows in the mini player, not restarted from page to page
await page.evaluate(() => {
  const f = document.querySelector('iframe[src*="facebook.com/plugins"]')
  if (f) f.dataset.mark = 'stage'
})
await go(page, '/sports')
await page.waitForTimeout(3000)
await page.evaluate(() => {
  const f = document.querySelector('aside[aria-label^="Live now"] iframe')
  if (f) f.dataset.mark = 'dock'
})
s = await state(page)
note(Boolean(s.dock?.facebook) && s.facebookPlayers === 1, `on /sports: the Facebook broadcast plays in the mini player (${s.dock?.label})`)
note(s.dock && !s.dock.popOut, 'on /sports: no pop-out button for a Facebook broadcast')
await go(page, '/')
await page.waitForTimeout(4000)
s = await state(page)
const heroChip = await page.evaluate(() => document.querySelector('main section .chip')?.textContent?.trim() ?? null)
note(s.dock?.mark === 'dock' && s.facebookPlayers === 1, `home: the same mini player keeps playing, one player on the page (${s.facebookPlayers})`)
note(Boolean(heroChip?.includes('mini player')), `home: the banner says the stream is in the mini player (${heroChip})`)
await page.screenshot({ path: path.join(OUT, 'facebook-dock-home-1440.jpg'), type: 'jpeg', quality: 80 })
note(page.errors.length === 0, `no script errors ${page.errors.join(' ')}`)
await page.context().close()

// 3. a visit that starts on the home page: the banner shows the broadcast
{
  const home = await newPage()
  await home.goto(`${base}/`, { waitUntil: 'domcontentloaded' })
  await home.waitForTimeout(6000)
  const h = await state(home)
  const label = await home.evaluate(() => document.querySelector('main section')?.getAttribute('aria-label') ?? null)
  const chip = await home.evaluate(() => document.querySelector('main section .chip')?.textContent?.trim() ?? null)
  // No label of ours over Facebook's own header and LIVE badge.
  note(h.facebookPlayers === 1 && label === `Live now: ${FB_TITLE}` && chip === null && !h.dock, `home banner: Facebook's player, announced as live, nothing drawn over it (${label})`)
  await home.screenshot({ path: path.join(OUT, 'facebook-home-1440.jpg'), type: 'jpeg', quality: 80 })
  const phone = await newPage({ size: { width: 390, height: 844 } })
  await phone.goto(`${base}/live`, { waitUntil: 'domcontentloaded' })
  await phone.waitForTimeout(6000)
  const p = await state(phone)
  note(p.facebookPlayers === 1 && p.stage?.width === 390, `phone: the Live page shows the broadcast full width (${JSON.stringify(p.stage)})`)
  await phone.screenshot({ path: path.join(OUT, 'facebook-live-390.jpg'), type: 'jpeg', quality: 80 })
  note(home.errors.length === 0 && phone.errors.length === 0, `no script errors ${[...home.errors, ...phone.errors].join(' ')}`)
  await home.context().close()
  await phone.context().close()
}

// 4. Facebook comes first when both are live; when Facebook ends, the YouTube stream takes over
{
  const both = await newPage({ youtube: ALWAYS_LIVE })
  await both.goto(`${base}/live`, { waitUntil: 'domcontentloaded' })
  await both.waitForTimeout(15000)
  const b = await state(both)
  note(b.facebookPlayers === 1 && b.youtubePlayers === 0 && b.button?.text === 'Watch on Facebook', `both live: the Facebook broadcast shows, not YouTube (${b.facebookPlayers} Facebook, ${b.youtubePlayers} YouTube)`)
  both.facebook = false
  await both.reload({ waitUntil: 'domcontentloaded' })
  await both.waitForTimeout(15000)
  const y = await state(both)
  note(y.facebookPlayers === 0 && y.youtubePlayers === 1 && y.button?.text === 'Watch on YouTube', `Facebook over, YouTube still live: the YouTube stream shows (${y.youtubePlayers} YouTube)`)
  await both.context().close()
}

// 5. after the broadcast: the picture comes back
{
  const after = await newPage({ facebook: false })
  await after.goto(`${base}/live`, { waitUntil: 'domcontentloaded' })
  await after.waitForTimeout(6000)
  const a = await state(after)
  note(a.facebookPlayers === 0 && a.chip === null && a.heading === 'Watch RBAC News live', 'off air on both: the picture and no player')
  await after.context().close()
}

await browser.close()
console.log(failed ? `\n${failed} failed` : '\nFacebook Live shows on the site')
process.exit(failed ? 1 : 0)
