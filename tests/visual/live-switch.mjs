// Checks the Live page's automatic switch, in a real browser:
//   1. with RBAC's own channel: off air, the picture stays and no player is left behind;
//   2. with the embed pointed at a channel that broadcasts around the clock (Al Jazeera English),
//      the stream takes the picture's place by itself.
// The second case swaps the channel id in the embed's address inside the test browser only.
//
// Usage: node tests/visual/live-switch.mjs [--base=http://localhost:3100]
import { chromium } from 'playwright-core'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '__diff__')
const base = (process.argv.find((a) => a.startsWith('--base=')) || '').split('=')[1] || 'http://localhost:3100'
const RBAC = 'UCA18GtEGGsfW7yxDrEFMsxg'
const ALWAYS_LIVE = 'UCNye-wNBqNL5ZzHSJj3l8Bg'
const browser = await chromium.launch({ channel: 'chrome' })
let failed = 0
const note = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`)
  if (!ok) failed++
}

async function run(name, swapChannel, size = { width: 1440, height: 900 }) {
  const mobile = size.width <= 430
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: mobile ? 1 : 0.6, isMobile: mobile, hasTouch: mobile })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)))
  let embeds = 0
  await page.route(/youtube-nocookie\.com\/embed\/live_stream/, (route) => {
    embeds++
    const url = route.request().url()
    return swapChannel ? route.continue({ url: url.replace(RBAC, ALWAYS_LIVE) }) : route.continue()
  })
  await page.goto(`${base}/live`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(swapChannel ? 9000 : 6000)
  const state = await page.evaluate(() => ({
    heading: document.querySelector('main h1')?.textContent,
    chip: document.querySelector('main .chip')?.textContent?.trim() || null,
    poster: Boolean(document.querySelector('main a[aria-label="Watch RBAC News live on YouTube"] img')),
    frames: document.querySelectorAll('main iframe').length,
    frameVisible: (() => {
      const f = document.querySelector('main iframe')
      return f ? getComputedStyle(f.parentElement).opacity === '1' && f.getBoundingClientRect().width > 300 : false
    })(),
    // the masthead's live dot: on the Watch Live pill, or beside the Live link; absent or idle off air
    headerDotIdle: (() => {
      const dot = document.querySelector('#site > header .btn-live .live-dot, #site > header a[href="/live"] .live-dot')
      return !dot || dot.hasAttribute('data-idle')
    })(),
    stage: (() => {
      const r = document.querySelector('[data-live-stage]')?.getBoundingClientRect()
      return r ? { width: Math.round(r.width), height: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom) } : null
    })(),
    viewport: { width: window.innerWidth, height: window.innerHeight },
    button: document.querySelector('main a.btn-live')?.textContent?.trim(),
  }))
  await page.screenshot({ path: path.join(OUT, `live-${name}.jpg`), type: 'jpeg', quality: 80 })
  console.log(`--- ${name}:`, JSON.stringify(state), `| embed requests: ${embeds}`, errors.length ? `| errors: ${JSON.stringify(errors)}` : '')
  await context.close()
  return { state, embeds, errors }
}

const off = await run('off-air', false)
note(off.embeds >= 1, 'off air: the page asked YouTube once on arrival')
note(off.state.poster && off.state.frames === 0, 'off air: the picture is shown and no player is left in the page')
note(off.state.heading === 'Watch RBAC News live' && !off.state.chip, 'off air: the heading and label say nothing about being live')
note(off.state.headerDotIdle === true, 'off air: the Watch Live dot in the masthead is idle')
note(off.errors.length === 0, 'off air: no script errors')

const on = await run('on-air', true)
note(!on.state.poster && on.state.frames === 1 && on.state.frameVisible, 'on air: the stream replaced the picture by itself')
{
  const { stage, viewport } = on.state
  const fits = Math.min(viewport.width, ((viewport.height - 192) * 16) / 9)
  note(stage.width >= fits - 2 && stage.width > off.state.stage.width * 1.3, `on air: the stream is ${stage.width}x${stage.height}, as large as the ${viewport.width}x${viewport.height} window can show whole (the picture was ${off.state.stage.width}px wide)`)
  note(stage.bottom <= viewport.height, `on air: the whole player is on the screen without scrolling (ends at ${stage.bottom} of ${viewport.height}px)`)
}
note(on.state.chip === 'Live now', `on air: the page says “Live now” and shows the broadcast’s title: “${on.state.heading}”`)
note(on.state.headerDotIdle === false, 'on air: the Watch Live dot in the masthead is pulsing')
note(on.errors.length === 0, 'on air: no script errors')

// other screens: a full-HD monitor and a phone
for (const size of [{ width: 1920, height: 945 }, { width: 390, height: 844 }]) {
  const result = await run(`on-air-${size.width}`, true, size)
  const { stage, viewport } = result.state
  const fits = Math.min(viewport.width, Math.max(352, ((viewport.height - 192) * 16) / 9))
  note(result.state.chip === 'Live now' && Math.abs(stage.width - fits) <= 2, `on air at ${size.width}x${size.height}: the stream is ${stage.width}x${stage.height} (the largest that fits: ${Math.round(fits)}px wide)`)
}

await browser.close()
console.log(failed ? `\n${failed} failed` : '\nthe live switch works both ways')
process.exit(failed ? 1 : 0)
