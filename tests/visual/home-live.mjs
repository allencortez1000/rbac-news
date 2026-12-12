// Checks the home page's banner: the picture and the ticker off air, with no "Watch Live!" (the head's review,
// R8); the stream by itself on air.
// "On air" points the embed at a channel that broadcasts around the clock, in the test browser only.
import { chromium } from 'playwright-core'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '__diff__')
const base = (process.argv.find((a) => a.startsWith('--base=')) || '').split('=')[1] || 'http://localhost:3100'
const browser = await chromium.launch({ channel: 'chrome' })
let failed = 0
const note = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) failed++ }

for (const onAir of [false, true]) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 0.6 })).newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)))
  await page.route(/youtube-nocookie\.com\/embed\/live_stream/, (route) =>
    route.continue(onAir ? { url: route.request().url().replace('UCA18GtEGGsfW7yxDrEFMsxg', 'UCNye-wNBqNL5ZzHSJj3l8Bg') } : undefined))
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(onAir ? 9000 : 6000)
  const band = page.locator('main section').first()
  const state = await band.evaluate((el) => ({
    frames: el.querySelectorAll('iframe').length,
    frameVisible: (() => { const f = el.querySelector('iframe'); return f ? getComputedStyle(f.parentElement).opacity === '1' && f.getBoundingClientRect().width > 300 : false })(),
    poster: Boolean(el.querySelector('img[src*="on-air"]')),
    button: [...el.querySelectorAll('a.btn-watch')].filter((a) => a.offsetParent !== null).length,
    ticker: [...el.querySelectorAll('.ticker')].filter((t) => t.offsetParent !== null).reduce((n, t) => n + t.querySelectorAll('a.ticker-item').length, 0),
    chip: el.querySelector('.chip')?.textContent?.trim() || null,
    headline: el.getAttribute('aria-label'),
  }))
  await band.screenshot({ path: path.join(OUT, `home-live-${onAir ? 'on' : 'off'}.jpg`), type: 'jpeg', quality: 80 })
  console.log(onAir ? '--- on air' : '--- off air', JSON.stringify(state))
  if (onAir) {
    note(!state.poster && state.frameVisible, 'on air: the stream plays in the banner by itself')
    note(state.chip === 'Live now', `on air: "Live now" and the broadcast title: ${state.headline}`)
  } else {
    note(state.poster && state.frames === 0, 'off air: the banner is shown and no player is left behind')
    note(state.button === 0 && state.ticker > 0 && state.ticker % 2 === 0, `off air: no Watch Live! button, and the ticker's stories (twice, for the loop): ${state.button}, ${state.ticker}`)
  }
  note(errors.length === 0, `${onAir ? 'on' : 'off'} air: no script errors ${errors.join(' ')}`)
  await page.close()
}
await browser.close()
process.exit(failed ? 1 : 0)
