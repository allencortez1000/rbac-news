// Checks the mini live player, in a real browser: after the Live page (or the home banner) finds
// the channel live, moving to another page, the home page included, keeps the stream playing small
// in a corner, with one player only; it can be dragged, keeps its place across pages, goes away on
// the Live page, and stays closed once closed. A visit that starts on the home page watches the
// stream in the banner until the visitor moves on.
// "Live" points the embed at a channel that broadcasts around the clock, in this test browser only.
//
// Usage: node tests/visual/live-dock.mjs [--base=http://localhost:3100]
import { chromium } from 'playwright-core'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '__diff__')
const base = (process.argv.find((a) => a.startsWith('--base=')) || '').split('=')[1] || 'http://localhost:3100'
const ALWAYS_LIVE = 'UCNye-wNBqNL5ZzHSJj3l8Bg'
let failed = 0
const note = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`)
  if (!ok) failed++
}
const browser = await chromium.launch({ channel: 'chrome' })

async function newPage(size) {
  const mobile = size.width < 500
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: mobile ? 1 : 0.6, isMobile: mobile, hasTouch: mobile })
  const page = await context.newPage()
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(String(e).slice(0, 160)))
  await page.route(/youtube-nocookie\.com\/embed\/live_stream/, (r) =>
    r.continue({ url: r.request().url().replace(/channel=[^&]+/, `channel=${ALWAYS_LIVE}`) }),
  )
  return page
}

async function dockState(page) {
  return page.evaluate(() => {
    const dock = document.querySelector('aside[aria-label^="Live now"]')
    const frame = dock?.querySelector('iframe')
    const r = dock?.getBoundingClientRect()
    return {
      dock: Boolean(dock),
      label: dock?.getAttribute('aria-label') ?? null,
      frameSrc: frame?.src?.slice(0, 60) ?? null,
      frameId: frame?.id ?? null,
      box: r ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } : null,
      // Every YouTube player on the page, the hidden banner check included.
      players: document.querySelectorAll('iframe[src*="youtube"]').length,
    }
  })
}

const go = async (page, href) => {
  await page.evaluate((h) => document.querySelector(`a[href="${h}"]`)?.click(), href)
  await page.waitForURL((url) => url.pathname === href)
}

for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  const w = `${size.width}px:`
  const page = await newPage(size)

  // 1. a page other than home or Live, before any live was seen: no dock
  await page.goto(`${base}/news`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  note(!(await dockState(page)).dock, `${w} no mini player for a visitor who has not been watching`)

  // 2. the Live page finds the stream
  await page.goto(`${base}/live`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(12000)
  const stage = await page.evaluate(() => {
    const r = document.querySelector('[data-live-stage]')?.getBoundingClientRect()
    return { chip: document.querySelector('main .chip')?.textContent?.trim(), width: Math.round(r?.width ?? 0), bottom: Math.round(r?.bottom ?? 0) }
  })
  note(stage.chip === 'Live now' && stage.width === size.width && stage.bottom <= size.height, `${w} Live page full width and on screen without scrolling (${stage.width}px wide, ends at ${stage.bottom} of ${size.height})`)
  note(!(await dockState(page)).dock, `${w} no mini player on the Live page itself`)

  // 3. move to another page through the site's own links: the dock takes over
  await go(page, '/sports')
  await page.waitForTimeout(6000)
  const first = await dockState(page)
  note(first.dock && first.frameSrc?.includes('youtube') && first.box.w > 200, `${w} on /sports the stream plays small in the corner (${first.label})`)

  // 4. the home page: the dock stays, the banner does not start a second player
  await go(page, '/')
  await page.waitForTimeout(8000)
  const home = await dockState(page)
  const heroChip = await page.evaluate(() => document.querySelector('main section .chip')?.textContent?.trim() ?? null)
  note(home.dock && home.frameId === first.frameId, `${w} on the home page the same mini player keeps playing`)
  note(home.players === 1, `${w} on the home page only one player plays (${home.players})`)
  note(Boolean(heroChip?.includes('mini player')), `${w} the home banner says the stream is in the mini player (${heroChip})`)
  await page.screenshot({ path: path.join(OUT, `dock-home-${size.width}.jpg`), type: 'jpeg', quality: 80 })

  // 5. drag it by its bar: it moves, keeps playing, and cannot leave the window
  const bar = page.locator('aside[aria-label^="Live now"] > div').first()
  const barBox = await bar.boundingBox()
  const from = { x: barBox.x + barBox.width / 2, y: barBox.y + barBox.height / 2 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x - 200, from.y - 300, { steps: 8 })
  await page.mouse.up()
  const moved = await dockState(page)
  note(moved.box.y < home.box.y - 250 && moved.frameId === home.frameId, `${w} dragged up: from y ${home.box.y} to ${moved.box.y}, same player`)
  const movedBar = await bar.boundingBox()
  await page.mouse.move(movedBar.x + 40, movedBar.y + movedBar.height / 2)
  await page.mouse.down()
  await page.mouse.move(-500, -500, { steps: 6 })
  await page.mouse.up()
  const clamped = await dockState(page)
  note(clamped.box.x >= 8 && clamped.box.y >= 8 && clamped.box.x <= 12 && clamped.box.y <= 12, `${w} dragged off the window, it stops at the edge (${clamped.box.x}, ${clamped.box.y})`)

  // 6. the place is kept on the next page, the arrow keys move it, a double-click puts it back
  await go(page, '/about')
  await page.waitForTimeout(1500)
  const kept = await dockState(page)
  note(kept.box.x === clamped.box.x && kept.box.y === clamped.box.y && kept.frameId === home.frameId, `${w} on /about it is where it was left, same player`)
  await page.getByRole('button', { name: /Move the live player/ }).focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowRight')
  const keyed = await dockState(page)
  note(keyed.box.y === kept.box.y + 20 && keyed.box.x === Math.min(kept.box.x + 20, size.width - kept.box.w - 8), `${w} the arrow keys move it (${kept.box.x},${kept.box.y} to ${keyed.box.x},${keyed.box.y})`)
  await bar.dblclick({ position: { x: 120, y: 10 } })
  const reset = await dockState(page)
  note(reset.box.y + reset.box.h >= size.height - 20, `${w} a double-click puts it back in the corner (bottom at ${reset.box.y + reset.box.h})`)

  // 7. the pop-out button shows only where the browser can pop out (Chrome on a computer)
  const canPop = await page.evaluate(() => 'documentPictureInPicture' in window)
  const popButton = await page.getByRole('button', { name: /Pop out/ }).count()
  note(popButton === (canPop ? 1 : 0), `${w} pop-out button ${popButton ? 'shown' : 'hidden'} (browser support: ${canPop})`)
  if (popButton) {
    // It opens a small window of its own, which stays over other tabs; the page stops its own player.
    const opened = page.context().waitForEvent('page')
    await page.getByRole('button', { name: /Pop out/ }).click()
    const pip = await opened
    await page.waitForTimeout(8000)
    const ytFrame = pip.frames().find((f) => f.url().includes('youtube'))
    const video = ytFrame ? await ytFrame.evaluate(() => { const v = document.querySelector('video'); return v ? { playing: !v.paused, width: v.videoWidth } : null }).catch(() => null) : null
    const popped = await dockState(page)
    const noteText = await page.evaluate(() => document.querySelector('aside[aria-label^="Live now"]')?.innerText ?? '')
    note(Boolean(video?.playing && video.width > 0), `${w} the pop-out window plays the stream (${JSON.stringify(video)})`)
    note(popped.players === 0 && noteText.includes('pop-out window'), `${w} while popped out, the page plays nothing and says where the stream is`)
    await pip.screenshot({ path: path.join(OUT, `dock-popout.jpg`), type: 'jpeg', quality: 80 }).catch(() => {})
    await page.getByRole('button', { name: 'Bring it back' }).click()
    await page.waitForTimeout(5000)
    const back = await dockState(page)
    note(pip.isClosed() && back.players === 1, `${w} "Bring it back" closes the window and the stream returns to the corner`)
  }

  // 8. back on the Live page the dock steps aside
  await go(page, '/live')
  await page.waitForTimeout(1500)
  note(!(await dockState(page)).dock, `${w} back on the Live page, the mini player is gone`)

  // 9. closed stays closed, and the home banner plays the stream itself again
  await go(page, '/news')
  await page.waitForTimeout(4000)
  await page.getByRole('button', { name: 'Close the live player' }).click()
  await go(page, '/sports')
  await page.waitForTimeout(2000)
  note(!(await dockState(page)).dock, `${w} once closed, it stays closed`)
  await go(page, '/')
  await page.waitForTimeout(12000)
  const after = await page.evaluate(() => document.querySelector('main section .chip')?.textContent?.trim() ?? null)
  note(after === 'Live now' && !(await dockState(page)).dock, `${w} with the mini player closed, the home banner plays the stream (${after})`)
  note(page.errors.length === 0, `${w} no script errors ${page.errors.join(' ')}`)
  await page.context().close()
}

// 10. a visit that starts on the home page: the banner plays it, no dock until the visitor moves on
{
  const page = await newPage({ width: 1440, height: 900 })
  await page.goto(`${base}/`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(12000)
  const chip = await page.evaluate(() => document.querySelector('main section .chip')?.textContent?.trim() ?? null)
  note(chip === 'Live now' && !(await dockState(page)).dock, `start on home: the banner plays the stream, no mini player (${chip})`)
  await go(page, '/news')
  await page.waitForTimeout(6000)
  const moved = await dockState(page)
  note(moved.dock && moved.players === 1, `start on home: on /news the stream follows in the mini player`)
  note(page.errors.length === 0, `start on home: no script errors ${page.errors.join(' ')}`)
  await page.context().close()
}

await browser.close()
console.log(failed ? `\n${failed} failed` : '\nthe mini player works')
process.exit(failed ? 1 : 0)
