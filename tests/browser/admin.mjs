// Every button of the admin, pressed in a real browser (the head's review, R2). A button failed in
// the head's demo and its steps were not written down, so each action of the admin is tried here and
// must end without an error: signing in and out; a story published (with a picture), edited, turned
// with Rotate 90°, hidden and shown again, moved in "5 things today", scheduled and put out early,
// scheduled and cancelled, kept as a draft and shown, and deleted from the list and from its page;
// every link of the Stories page; every tab of the header; a show saved, changed, featured and
// deleted; the Facebook live put on and ended; the seasonal video (on its own tab) uploaded, played
// by the home page in its banner and, during a live, in its Live slot (and back in the banner once
// the live ends, on the page still open), carried on small in the corner of the next pages (which a
// live takes over until it ends) until closed, given dates, which it keeps by the visitor's clock
// (coming and going on a page left open, and gone from a page kept from before its end), and turned
// off, which a page left open follows; advertisers' videos
// saved, moved, changed and deleted. Each save, upload, move and delete must put up the window over
// the page (BusyDialog), which nothing closes before the work is done, not even for a moment, and
// which stays up until the page a save opens is on screen. What was done, or what could not be and
// why, must then say so in a window in the middle of the page (NoticeDialog), at once in the place
// of the first, until it is closed (OK, Esc, or a click beside it), with the field to put right then
// given the keyboard; and the notice a page opens with must not come back after a reload.
//
// It never touches the real database. It starts the site itself without it (SUPABASE_URL and
// SUPABASE_SECRET_KEY set empty, which Next.js keeps over .env.local), on a port nothing else uses,
// so the admin saves into a folder of its own that is deleted at the end. It signs in with a session
// cookie, since the built-in account's password is not in the code (a wrong one is tried too).
//
// Usage: npm run build, then npm run verify:browser   (Node 24 or later, Google Chrome)
//        node tests/browser/admin.mjs [--port=3200] [--keep]   (--keep leaves the folders)
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pngjs from 'pngjs'
import { chromium } from 'playwright-core'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const option = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1]
const PORT = Number(option('port') ?? 3200)
const BASE = `http://localhost:${PORT}`
const KEEP = process.argv.includes('--keep')

if (!existsSync(path.join(ROOT, '.next', 'BUILD_ID'))) {
  console.error('There is no build of the site: run npm run build first.')
  process.exit(1)
}
// Something already answering on the port could be a site with the real database behind it.
if (await fetch(BASE).then(() => true, () => false)) {
  console.error(`Something already answers on port ${PORT}: stop it, or pick another port with --port=.`)
  process.exit(1)
}

const { signSession } = await import('../../src/lib/admin/auth.ts')

// ── what the check needs: its folders, a picture, a video ────────────────────

const DATA = mkdtempSync(path.join(os.tmpdir(), 'rbac-admin-check-data-'))
const run = randomBytes(3).toString('hex')
const named = (what) => `Admin check ${run} ${what}`

/** A landscape PNG, 900 × 600, with a gradient so that turning it shows. */
function picture(width, height) {
  const png = new pngjs.PNG({ width, height })
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (width * y + x) << 2
      png.data[i] = Math.round((x / width) * 255)
      png.data[i + 1] = Math.round((y / height) * 255)
      png.data[i + 2] = 120
      png.data[i + 3] = 255
    }
  }
  return pngjs.PNG.sync.write(png)
}
const PICTURE = { name: 'admin-check.png', mimeType: 'image/png', buffer: picture(900, 600) }
// An MP4's first box and some bytes: the site takes it as a video (it is not played here).
const VIDEO = {
  name: 'admin-check.mp4',
  mimeType: 'video/mp4',
  buffer: Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.from([0, 0, 2, 0]), Buffer.from('isomiso2'), Buffer.alloc(8192)]),
}
/**
 * A video that plays, for the seasonal greeting, which follows a visitor only while it plays: three
 * seconds recorded in the browser's `page` (a WebM, which the site takes as it takes an MP4).
 */
async function playableVideo(page) {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 320
    canvas.height = 180
    const context = canvas.getContext('2d')
    const recorder = new MediaRecorder(canvas.captureStream(25), { mimeType: 'video/webm' })
    const chunks = []
    recorder.ondataavailable = (event) => chunks.push(event.data)
    const stopped = new Promise((resolve) => (recorder.onstop = resolve))
    recorder.start(250)
    const began = performance.now()
    await new Promise((resolve) => {
      const draw = () => {
        const seconds = (performance.now() - began) / 1000
        context.fillStyle = `hsl(${Math.round(seconds * 120) % 360} 60% 40%)`
        context.fillRect(0, 0, 320, 180)
        context.fillStyle = '#fff'
        context.font = '64px sans-serif'
        context.fillText(seconds.toFixed(1), 90, 115)
        if (seconds < 3) requestAnimationFrame(draw)
        else resolve()
      }
      requestAnimationFrame(draw)
    })
    recorder.stop()
    await stopped
    const reader = new FileReader()
    const read = new Promise((resolve) => (reader.onload = () => resolve(String(reader.result).split(',')[1])))
    reader.readAsDataURL(new Blob(chunks, { type: 'video/webm' }))
    return read
  })
  return { name: 'admin-check-greeting.webm', mimeType: 'video/webm', buffer: Buffer.from(base64, 'base64') }
}

// ── the site, without the database ──────────────────────────────────────────

const secret = randomBytes(32).toString('base64url')
const serverLog = []
const server = spawn(process.execPath, [path.join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', String(PORT)], {
  cwd: ROOT,
  env: { ...process.env, SUPABASE_URL: '', SUPABASE_SECRET_KEY: '', ADMIN_DATA_DIR: DATA, ADMIN_SESSION_SECRET: secret, NETLIFY_BLOBS_CONTEXT: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
for (const stream of [server.stdout, server.stderr]) stream.on('data', (chunk) => serverLog.push(...String(chunk).split(/\r?\n/).filter(Boolean)))

async function siteReady() {
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) throw new Error(`the site stopped: ${serverLog.slice(-5).join(' | ')}`)
    if (await fetch(`${BASE}/admin/login`).then((r) => r.ok, () => false)) return
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error('the site did not start within a minute')
}

// ── steps ───────────────────────────────────────────────────────────────────

const results = []
async function step(name, check) {
  try {
    const detail = await check()
    results.push(true)
    console.log(`ok    ${name}${detail ? `  (${detail})` : ''}`)
  } catch (error) {
    results.push(false)
    // The line of this file it stopped at (a wait that ran out of time says only how long it waited).
    const line = String(error?.stack ?? '').match(/admin\.mjs:(\d+)/)?.[1]
    console.log(`FAIL  ${name}\n      ${String(error?.message ?? error).split('\n')[0]}${line ? `  (tests/browser/admin.mjs:${line})` : ''}`)
  }
}
const expect = (condition, message) => {
  if (!condition) throw new Error(message)
}

/** Waits until React has taken over the page's forms (a press before that may go unanswered). */
async function hydrated(page) {
  await page.waitForLoadState('load')
  await page.waitForFunction(() => {
    const form = document.querySelector('main form') ?? document.querySelector('form')
    return !!form && Object.keys(form).some((key) => key.startsWith('__reactProps'))
  })
}
/** The window in the middle of the page that says what was done, or what could not be (NoticeDialog). */
const noticeWindow = (page) => page.locator('dialog.notice-dialog[open]')
/** Closes that window: with OK, Esc, or a click on the shade beside it. */
async function closeNotice(page, how = 'ok') {
  const window = noticeWindow(page)
  if (how === 'esc') await page.keyboard.press('Escape')
  else if (how === 'beside') await page.mouse.click(6, 6)
  else await window.getByRole('button', { name: 'OK', exact: true }).click()
  await window.waitFor({ state: 'detached', timeout: 5000 })
}
/**
 * Waits for the window to say `text` (in its title or under it), as what was done ('done') or in red
 * ('problem'), and closes it with OK; with `keep`, leaves it up and gives it.
 */
async function notice(page, text, { tone = 'done', keep = false, timeout = 15000 } = {}) {
  const window = noticeWindow(page).filter({ hasText: text })
  await window.waitFor({ timeout })
  const said = await window.getAttribute('data-notice')
  expect(said === tone, `the window saying “${text}” is “${said}”, not “${tone}”`)
  if (keep) return window
  await closeNotice(page)
}
/** What has the keyboard: the id of the element. */
const focused = (page) => page.evaluate(() => document.activeElement?.id ?? '')
/** Whether the element `id` gets the keyboard (a closed window gives it once it has told the page that it closed). */
const getsKeyboard = (page, id) => page.waitForFunction((want) => document.activeElement?.id === want, id, { timeout: 3000 }).then(() => true, () => false)
/**
 * The next address the page goes to that `pattern` matches, as it was then: the page takes a
 * notice's parameters (?saved=…) off its address as soon as it shows the notice. Ask before the press.
 */
function nextAddress(page, pattern, timeout = 20000) {
  return new Promise((resolve, reject) => {
    const went = (frame) => {
      if (frame !== page.mainFrame() || !pattern.test(frame.url())) return
      clearTimeout(timer)
      page.off('framenavigated', went)
      resolve(frame.url())
    }
    const timer = setTimeout(() => {
      page.off('framenavigated', went)
      reject(new Error(`the page did not go to ${pattern} within ${timeout / 1000} s`))
    }, timeout)
    page.on('framenavigated', went)
  })
}
const publicStatus = (href) => fetch(`${BASE}${href}`, { redirect: 'manual' }).then((r) => r.status)

/** What the list says of a story just saved, published now, scheduled or kept hidden. */
const SAID_OF_SAVED = { now: 'is on the site.', schedule: 'goes out by itself', hidden: 'is hidden: the site does not show it.' }

/** Writes a new story in the form and saves it; returns its id and its address on the site. */
async function newStory(page, title, { publish = 'now', top5 = false, file = null } = {}) {
  await page.goto(`${BASE}/admin/stories/new`)
  await hydrated(page)
  await page.fill('#title', title)
  await page.fill('#body', `${title}, written by the admin check.\n\nA second paragraph.`)
  if (file) await page.setInputFiles('#imageFile', file)
  if (publish !== 'now') await page.check(`#publish-${publish}`)
  if (top5) await page.getByRole('checkbox', { name: /5 things today/ }).check()
  const opened = nextAddress(page, /\/admin\?saved=/)
  await page.getByRole('button', { name: { now: 'Publish story', schedule: 'Schedule story', hidden: 'Save draft' }[publish] }).first().click()
  const id = new URL(await opened).searchParams.get('saved')
  await notice(page, `“${title}” ${SAID_OF_SAVED[publish]}`)
  return { id, href: `/news/${await storySlug(page, id)}` }
}
const storySlug = async (page, id) => {
  const html = await (await page.request.get(`${BASE}/admin/stories/${encodeURIComponent(id)}`)).text()
  const input = /<input[^>]*id="slug"[^>]*>/.exec(html)?.[0] ?? ''
  const slug = /value="([^"]+)"/.exec(input)?.[1]
  if (!slug) throw new Error(`no web address on the page of story ${id}`)
  return slug
}

let failedEarly = null
const browser = await chromium.launch({ channel: 'chrome' }).catch((error) => {
  failedEarly = `Google Chrome could not be started: ${error.message.split('\n')[0]}`
  return null
})

try {
  if (failedEarly) throw new Error(failedEarly)
  await siteReady()
  console.log(`The site runs without the database on port ${PORT}; the admin saves into ${DATA}\n`)

  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  await context.addCookies([{ name: 'rbac_admin', value: signSession('rbacadmin', secret, 3600), domain: 'localhost', path: '/admin', httpOnly: true, sameSite: 'Lax' }])
  // What each window over the page (BusyDialog) said, in every page of the admin: each save, upload,
  // move and delete must put one up (checked near the end).
  const windowsSeen = new Set()
  await context.exposeBinding('reportBusyWindow', (_source, title) => void windowsSeen.add(title))
  await context.addInitScript(() => {
    const told = new WeakMap()
    new MutationObserver(() => {
      for (const title of document.querySelectorAll('dialog.busy-dialog [data-busy-title]')) {
        if (told.get(title) === title.textContent) continue
        told.set(title, title.textContent)
        void window.reportBusyWindow(title.textContent)
      }
    }).observe(document, { subtree: true, childList: true, characterData: true })
  })
  const busyWindow = (page) => page.locator('dialog.busy-dialog[open]')
  const page = await context.newPage()
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(`${page.url()}: ${error.message}`))
  page.on('console', (message) => message.type() === 'error' && pageErrors.push(`${page.url()}: ${message.text()}`))
  page.on('dialog', (dialog) => dialog.accept())

  // ── signing in ──
  await step('sign-in: the admin sends a visitor to the sign-in page, and a wrong password is refused, in a window', async () => {
    const visitor = await browser.newContext()
    const login = await visitor.newPage()
    await login.goto(`${BASE}/admin`)
    expect(login.url().includes('/admin/login'), `not sent to the sign-in page but to ${login.url()}`)
    await hydrated(login)
    await login.fill('input[name=username]', 'rbacadmin')
    await login.fill('input[name=password]', `not the password ${run}`)
    await login.getByRole('button', { name: 'Sign in' }).click()
    await notice(login, 'Wrong username or password.', { tone: 'problem' })
    expect(await getsKeyboard(login, 'password'), `after the window, “${await focused(login)}” has the keyboard, not the password`)
    await visitor.close()
  })

  // ── a story, from writing to deleting ──
  const first = named('story with a picture')
  let story = null
  await step('story: Publish story, with an uploaded picture', async () => {
    story = await newStory(page, first, { file: PICTURE })
    return story.href
  })

  // Before anything else is saved: the save must have gone into this check's own folder.
  const saved = existsSync(path.join(DATA, 'admin.json')) ? readFileSync(path.join(DATA, 'admin.json'), 'utf8') : ''
  if (!saved.includes(first)) throw new Error(`STOP: the story was not saved into the check's folder (${DATA}). Nothing else is tried.`)
  results.push(true)
  console.log('ok    the save went into the check’s own folder, not a database')

  await step('story: it is on the site at once, with its picture', async () => {
    const response = await fetch(`${BASE}${story.href}`)
    const html = await response.text()
    expect(response.status === 200 && html.includes(first), `${story.href} answered ${response.status}${response.status === 200 ? ' without the headline' : ''}`)
    const upload = /\/uploads\/[\w.-]+\.png/.exec(html)?.[0]
    expect(upload, 'the page has no uploaded picture')
    const image = await fetch(`${BASE}${upload}`)
    expect(image.status === 200 && image.headers.get('content-type') === 'image/png', `the picture answered ${image.status} ${image.headers.get('content-type')}`)
    return upload
  })

  const edited = `${first} (edited)`
  await step('story: Save changes, with a new headline', async () => {
    await page.goto(`${BASE}/admin/stories/${encodeURIComponent(story.id)}`)
    await hydrated(page)
    await page.fill('#title', edited)
    await page.getByRole('button', { name: 'Save changes' }).first().click()
    await page.waitForURL(/\/admin\?saved=/, { timeout: 20000 })
    await notice(page, `“${edited}” is on the site.`)
  })

  await step('story: Rotate 90° turns the picture, which is saved upright as a portrait', async () => {
    await page.goto(`${BASE}/admin/stories/${encodeURIComponent(story.id)}`)
    await hydrated(page)
    await page.waitForFunction(() => document.querySelector('input[name=imageWidth]')?.value === '900')
    await page.getByRole('button', { name: 'Rotate 90°' }).click()
    await page.getByText(/it is uploaded when you save/).waitFor({ timeout: 15000 })
    expect(await page.getByRole('radio', { name: 'Portrait 3:4' }).isChecked(), 'the photo mode did not follow the turned picture to Portrait')
    await page.getByRole('button', { name: 'Save changes' }).first().click()
    await page.waitForURL(/\/admin\?saved=/, { timeout: 20000 })
    await page.goto(`${BASE}/admin/stories/${encodeURIComponent(story.id)}`)
    await hydrated(page)
    await page.waitForFunction(() => document.querySelector('input[name=imageWidth]')?.value !== '')
    const size = await page.evaluate(() => `${document.querySelector('input[name=imageWidth]').value} × ${document.querySelector('input[name=imageHeight]').value}`)
    expect(size === '600 × 900', `the saved picture is ${size}, not 600 × 900`)
    expect(await page.getByRole('radio', { name: 'Portrait 3:4' }).isChecked(), 'the saved story is not in Portrait mode')
    return size
  })

  await step('story: Hide from the site, then Undo', async () => {
    await page.goto(`${BASE}/admin`)
    await hydrated(page)
    await page.getByRole('button', { name: `Hide “${edited}” from the site` }).click()
    // Undo is in the window that says so.
    const hidden = await notice(page, `“${edited}” is hidden: the site no longer shows it.`, { keep: true })
    expect((await publicStatus(story.href)) === 404, 'the hidden story still answers on the site')
    await hidden.getByRole('button', { name: 'Undo' }).click()
    await notice(page, `“${edited}” shows on the site again.`)
    expect((await publicStatus(story.href)) === 200, 'the story did not come back on the site')
  })

  await step('story: the order of “5 things today”, moved with ↓', async () => {
    const a = named('pick A')
    const b = named('pick B')
    await newStory(page, a, { top5: true })
    await newStory(page, b, { top5: true })
    const order = () => page.locator('section[aria-labelledby="order-title"] ol > li a').allTextContents()
    await page.goto(`${BASE}/admin`)
    await hydrated(page)
    const before = (await order()).filter((title) => title === a || title === b)
    expect(before.length === 2, `the picks list shows ${before.length} of the 2 picks`)
    await page.getByRole('button', { name: `Move “${before[0]}” down` }).click()
    await page.waitForFunction(([was, next]) => {
      const titles = [...document.querySelectorAll('section[aria-labelledby="order-title"] ol > li a')].map((link) => link.textContent)
      return titles.indexOf(next) > -1 && titles.indexOf(was) > titles.indexOf(next)
    }, before, { timeout: 15000 })
    const after = (await order()).filter((title) => title === a || title === b)
    expect(after[0] === before[1] && after[1] === before[0], `the order is ${after.join(', ')}`)
    return `${before[1].slice(-6)} now first`
  })

  await step('story: Schedule story, then Publish now from Upcoming', async () => {
    const title = named('scheduled, put out early')
    const scheduled = await newStory(page, title, { publish: 'schedule' })
    expect((await publicStatus(scheduled.href)) === 404, 'a scheduled story already answers on the site')
    await hydrated(page)
    await page.getByRole('button', { name: `Put “${title}” out now` }).first().click()
    await notice(page, `“${title}” is on the site now, before its time.`)
    expect((await publicStatus(scheduled.href)) === 200, 'the story put out early is not on the site')
  })

  await step('story: Schedule story, then Cancel its schedule', async () => {
    const title = named('scheduled, cancelled')
    await newStory(page, title, { publish: 'schedule' })
    await hydrated(page)
    await page.getByRole('button', { name: `Cancel the schedule of “${title}”` }).first().click()
    await notice(page, `“${title}” will not go out`)
  })

  await step('story: Save draft (Keep hidden), then Show on the site from the Hidden tab', async () => {
    const title = named('draft')
    const draft = await newStory(page, title, { publish: 'hidden' })
    expect((await publicStatus(draft.href)) === 404, 'a draft answers on the site')
    await page.locator('nav[aria-label="On the site or hidden"] a', { hasText: 'Hidden' }).click()
    await page.waitForURL(/status=hidden/)
    await hydrated(page)
    await page.getByRole('button', { name: `Show “${title}” on the site` }).click()
    await notice(page, `“${title}” shows on the site again.`)
    expect((await publicStatus(draft.href)) === 200, 'the draft did not go on the site')
  })

  await step('story: Delete from the list', async () => {
    const title = named('deleted from the list')
    const doomed = await newStory(page, title)
    await hydrated(page)
    await page.getByRole('button', { name: `Delete “${title}”` }).click()
    await notice(page, `“${title}” is off the site and out of this list.`)
    expect((await publicStatus(doomed.href)) === 404, 'the deleted story still answers on the site')
  })

  await step('story: Delete this story, from its own page', async () => {
    await page.goto(`${BASE}/admin/stories/${encodeURIComponent(story.id)}`)
    await hydrated(page)
    await page.getByRole('button', { name: 'Delete this story' }).click()
    await page.waitForURL(/\/admin\?deleted=1/, { timeout: 20000 })
    await notice(page, 'The story is off the site and out of this list.')
    expect((await publicStatus(story.href)) === 404, 'the deleted story still answers on the site')
  })

  await step('stories: every link of the Stories page opens (tabs, filters, sorting, pages)', async () => {
    await page.goto(`${BASE}/admin`)
    const links = [...new Set(await page.locator('main a[href^="/admin"]').evaluateAll((all) => all.map((a) => a.getAttribute('href'))))].filter((href) => !href.startsWith('/admin/stories/'))
    const broken = []
    for (const href of links) {
      const response = await page.goto(`${BASE}${href}`)
      if (!response || response.status() !== 200) broken.push(`${href} (${response?.status()})`)
    }
    expect(broken.length === 0, `broken: ${broken.join(', ')}`)
    return `${links.length} links`
  })

  // ── the header's tabs ──
  await step('header: each tab opens its page and is the one marked, Seasonal video too', async () => {
    await page.goto(`${BASE}/admin`)
    await hydrated(page)
    const nav = page.locator('nav[aria-label="Admin"]')
    const tabs = await nav.locator('a').evaluateAll((all) => all.map((a) => ({ href: a.getAttribute('href'), label: a.textContent.trim() })))
    expect(tabs.some((tab) => tab.href === '/admin/seasonal' && tab.label === 'Seasonal video'), `no Seasonal video tab, only ${tabs.map((tab) => tab.label).join(', ')}`)
    // From Stories, each of the others in turn, then back to Stories.
    for (const tab of [...tabs.slice(1), tabs[0]]) {
      await nav.getByRole('link', { name: tab.label, exact: true }).click()
      await page.waitForURL(`${BASE}${tab.href}`, { timeout: 15000 })
      await page.getByRole('heading', { level: 1, name: tab.label, exact: true }).waitFor({ timeout: 15000 })
      const marked = (await nav.locator('a[aria-current="page"]').allTextContents()).map((text) => text.trim())
      expect(marked.length === 1 && marked[0] === tab.label, `on ${tab.href} the tab marked is ${marked.join(', ') || 'none'}`)
    }
    return tabs.map((tab) => tab.label).join(', ')
  })

  // ── a show ──
  const show = named('show')
  let showId = null
  await step('show: Save show, with a time on air', async () => {
    await page.goto(`${BASE}/admin/shows/new`)
    await hydrated(page)
    await page.fill('#title', show)
    await page.fill('#host', 'The admin check')
    await page.getByRole('checkbox', { name: 'Sunday' }).first().check({ force: true })
    await page.fill('#start-0', '03:10')
    await page.fill('#end-0', '03:40')
    const opened = nextAddress(page, /\/admin\/shows\?saved=/)
    await page.getByRole('button', { name: 'Save show' }).first().click()
    showId = new URL(await opened).searchParams.get('saved')
    await notice(page, `“${show}”: the site shows the change within a minute.`)
  })

  await step('show: Save changes, with a new host and as the featured show', async () => {
    await page.goto(`${BASE}/admin/shows/${encodeURIComponent(showId)}`)
    await hydrated(page)
    await page.fill('#host', 'The admin check, changed')
    await page.locator('input[name=featured]').check()
    await page.getByRole('button', { name: 'Save changes' }).first().click()
    await page.waitForURL(/\/admin\/shows\?saved=/, { timeout: 20000 })
    await notice(page, `“${show}”: the site shows the change within a minute.`)
    await page.goto(`${BASE}/admin/shows/${encodeURIComponent(showId)}`)
    expect((await page.inputValue('#host')) === 'The admin check, changed', 'the new host was not kept')
    expect(await page.locator('input[name=featured]').isChecked(), 'the show is not the featured one')
  })

  await step('show: Delete this show', async () => {
    await hydrated(page)
    await page.getByRole('button', { name: 'Delete this show' }).click()
    await page.waitForURL(/\/admin\/shows\?deleted=/, { timeout: 20000 })
    await notice(page, `“${show}” is off the Shows page`)
  })

  // ── the live, and the seasonal video ──
  await step('live: Put it on the site (Facebook), then End the live', async () => {
    await page.goto(`${BASE}/admin/live`)
    await hydrated(page)
    expect((await page.locator('#seasonal-file').count()) === 0, 'the Live page still has the seasonal video, which has its own tab')
    const facebook = page.locator('form[aria-labelledby="facebook-heading"]')
    await facebook.locator('#facebook-url').fill('https://www.facebook.com/rbacnews/videos/1234567890123456/')
    await facebook.locator('#facebook-title').fill(named('live'))
    await facebook.getByRole('button', { name: 'Put it on the site' }).click()
    await notice(page, 'The broadcast shows on the site')
    expect((await page.locator('main [role=status], main [role=alert]').count()) === 0, 'the form still says it on the page as well')
    await facebook.getByRole('button', { name: 'End the live' }).click()
    await notice(page, 'The Facebook live comes off the site')
  })

  await step('live: an address that is not a YouTube video is refused, in a window, and its box then has the keyboard', async () => {
    const youtube = page.locator('form[aria-labelledby="youtube-heading"]')
    await youtube.locator('#youtube-url').fill('https://example.com/not-a-video')
    await youtube.getByRole('button', { name: 'Put it on the site' }).click()
    await notice(page, 'That is not the address of a video on YouTube.', { tone: 'problem' })
    expect(await getsKeyboard(page, 'youtube-url'), `after the window, “${await focused(page)}” has the keyboard, not the address`)
  })

  const greeting = named('greeting')
  const seasonalForm = page.locator('form', { has: page.locator('#seasonal-file') })
  const saveSeasonal = async (message) => {
    await seasonalForm.getByRole('button', { name: 'Save', exact: true }).click()
    await notice(page, message, { timeout: 30000 })
  }
  /**
   * The home page as a new visitor opens it, in a browser of its own, without loading Facebook's and
   * YouTube's players. With `clock`, its clock can be moved on (home.clock.fastForward): it runs from
   * now (true), or from the time given.
   */
  const homePage = async ({ clock } = {}) => {
    const visitor = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    await visitor.route((url) => url.origin !== BASE, (route) => route.abort())
    const home = await visitor.newPage()
    home.on('pageerror', (error) => pageErrors.push(`home page: ${error.message}`))
    // The players' own files are not loaded here on purpose.
    home.on('console', (message) => message.type() === 'error' && !/Failed to load resource|net::ERR_/.test(message.text()) && pageErrors.push(`home page: ${message.text()}`))
    if (clock) await home.clock.install(clock === true ? {} : { time: clock })
    await home.goto(`${BASE}/`)
    await hydrated(home)
    await home.waitForTimeout(300)
    const band = home.locator('section[aria-labelledby="live-band-title"]')
    return {
      home,
      band,
      inBanner: home.locator(`section[aria-label="${greeting}"] video[aria-label="${greeting}"]`),
      inBand: band.locator(`video[aria-label="${greeting}"]`),
      close: () => visitor.close(),
    }
  }

  await step('seasonal video: Save, with an uploaded video, turned on', async () => {
    await page.goto(`${BASE}/admin/seasonal`)
    await hydrated(page)
    await page.setInputFiles('#seasonal-file', await playableVideo(page))
    await page.fill('#seasonal-title', greeting)
    await page.check('#seasonal-on')
    // The upload's answer is held while the window over the page is looked at: its progress, and Esc refused.
    let answer
    const held = new Promise((resolve) => (answer = resolve))
    const upload = '**/admin/ads/upload'
    // (Let go of only after the save: a route taken away while its request is held is answered twice.)
    await page.route(upload, async (route) => {
      await held
      await route.continue().catch(() => undefined)
    })
    try {
      await seasonalForm.getByRole('button', { name: 'Save', exact: true }).click()
      await busyWindow(page).locator('[role=progressbar]').waitFor({ timeout: 10000 })
      const says = await busyWindow(page).locator('[data-busy-title]').textContent()
      expect(says === 'Uploading the video…' || says === 'Finishing the upload…', `while uploading, the window says “${says}”`)
      await page.keyboard.press('Escape')
      expect((await busyWindow(page).count()) === 1, 'Esc closed the window during the upload')
    } finally {
      answer()
    }
    // What was done takes the place of the window of the work at once, over the same shade.
    const said = await notice(page, 'The home page plays it from now on', { timeout: 30000, keep: true })
    expect((await said.getAttribute('data-instant')) !== null, 'the window that says it was saved did not take the place of the other at once')
    expect((await said.locator('[data-notice-title]').textContent()) === 'Saved', `the window's title is “${await said.locator('[data-notice-title]').textContent()}”`)
    await closeNotice(page)
    await page.unroute(upload)
    expect((await busyWindow(page).count()) === 0, 'the window is still up after the save')
    expect(await page.locator('video[aria-label="The video saved now"]').count(), 'the saved video is not shown')
    const src = await page.locator('video[aria-label="The video saved now"]').getAttribute('src')
    const served = await fetch(`${BASE}${src}`, { headers: { Range: 'bytes=0-15' } })
    expect([200, 206].includes(served.status), `the uploaded video answered ${served.status}`)
    return src
  })

  await step('home page: while nothing is live, the banner plays the greeting, and the Live slot offers replays', async () => {
    const { band, inBanner, inBand, close } = await homePage()
    try {
      await inBanner.waitFor({ state: 'attached', timeout: 10000 })
      expect((await inBand.count()) === 0, 'the Live slot plays the greeting too')
      expect(await band.getByText('Watch replays').count(), 'the Live slot does not offer replays')
      // Like an ad: no buttons, no sound, over and over.
      const player = await inBanner.evaluate((video) => ({ controls: video.controls, loop: video.loop, muted: video.muted }))
      expect(!player.controls && player.loop && player.muted, `the greeting is not played like an ad: ${JSON.stringify(player)}`)
    } finally {
      await close()
    }
  })

  await step('home page: while RBAC is live, the live takes the banner and the greeting moves down to the Live slot, and back up once the live ends, without a reload', async () => {
    await page.goto(`${BASE}/admin/live`)
    await hydrated(page)
    const facebook = page.locator('form[aria-labelledby="facebook-heading"]')
    const endLive = async () => {
      await facebook.getByRole('button', { name: 'End the live' }).click()
      await notice(page, 'The Facebook live comes off the site')
    }
    await facebook.locator('#facebook-url').fill('https://www.facebook.com/rbacnews/videos/1234567890123456/')
    await facebook.locator('#facebook-title').fill(named('live'))
    await facebook.getByRole('button', { name: 'Put it on the site' }).click()
    await notice(page, 'The broadcast shows on the site')
    let live = true
    try {
      const { home, inBanner, inBand, close } = await homePage()
      try {
        await home.locator('section[aria-label^="Live now"] iframe[title$="(Facebook Live)"]').waitFor({ state: 'attached', timeout: 20000 })
        await inBand.waitFor({ state: 'attached', timeout: 10000 })
        expect((await inBanner.count()) === 0, 'the banner still plays the greeting during the live')
        live = false
        await endLive()
        // The page stays open. The banner asks again every two minutes, and at once when the visitor
        // comes back to the tab, which this does in place of the wait.
        await home.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
        await inBanner.waitFor({ state: 'attached', timeout: 10000 })
        await inBand.waitFor({ state: 'detached', timeout: 10000 })
      } finally {
        await close()
      }
    } finally {
      if (live) await endLive()
    }
  })

  await step('home page: opened after the live, it has the greeting in the banner', async () => {
    const { inBanner, inBand, close } = await homePage()
    try {
      await inBanner.waitFor({ state: 'attached', timeout: 10000 })
      expect((await inBand.count()) === 0, 'the Live slot still plays the greeting')
    } finally {
      await close()
    }
  })

  await step('home page: left, the greeting carries on small in the corner of the next pages, gives the corner to a live and comes back after it, and stays away once closed', async () => {
    const { home, inBanner, close } = await homePage()
    const corner = home.locator('aside[data-dock="greeting"]')
    const inCorner = corner.locator(`video[aria-label="${greeting}"]`)
    const liveCorner = home.locator('aside[data-dock="live"]')
    const open = async (href) => {
      await home.locator(`a[href="${href}"]:visible`).first().click()
      await home.waitForURL((url) => url.pathname === href, { timeout: 15000 })
    }
    await page.goto(`${BASE}/admin/live`)
    await hydrated(page)
    const facebook = page.locator('form[aria-labelledby="facebook-heading"]')
    let live = false
    const endLive = async () => {
      await facebook.getByRole('button', { name: 'End the live' }).click()
      await notice(page, 'The Facebook live comes off the site')
      live = false
    }
    try {
      await inBanner.waitFor({ state: 'attached', timeout: 10000 })
      await home.waitForFunction(() => JSON.parse(sessionStorage.getItem('rbac:seasonal-seen') ?? 'null')?.playing === true, null, { timeout: 10000 })
      await open('/about')
      await inCorner.waitFor({ timeout: 10000 })
      const small = await inCorner.evaluate((video) => ({ controls: video.controls, loop: video.loop, muted: video.muted }))
      expect(!small.controls && small.loop && small.muted, `the greeting in the corner is not played like an ad: ${JSON.stringify(small)}`)
      const box = await corner.boundingBox()
      expect(box && box.x + box.width > 1280 - 40 && box.y + box.height > 900 - 40, 'the greeting is not in the bottom-right corner')
      // On to another page: the same player carries on.
      await inCorner.evaluate((video) => (video.dataset.sameplayer = 'yes'))
      await open('/contact')
      expect((await corner.locator('video[data-sameplayer="yes"]').count()) === 1, 'the greeting started again on the next page')
      // Back home, it plays big again, and the corner is empty.
      await open('/')
      await inBanner.waitFor({ state: 'attached', timeout: 10000 })
      await corner.waitFor({ state: 'detached', timeout: 10000 })
      await open('/about')
      await inCorner.waitFor({ timeout: 10000 })

      // RBAC goes live on Facebook: the corner asks again (here when the visitor comes back to the tab) and plays the live instead.
      await facebook.locator('#facebook-url').fill('https://www.facebook.com/rbacnews/videos/1234567890123456/')
      await facebook.locator('#facebook-title').fill(named('live'))
      await facebook.getByRole('button', { name: 'Put it on the site' }).click()
      await notice(page, 'The broadcast shows on the site')
      live = true
      await home.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
      await liveCorner.locator('iframe[title$="(Facebook Live)"]').waitFor({ state: 'attached', timeout: 15000 })
      await corner.waitFor({ state: 'detached', timeout: 10000 })
      // The live ends: the corner hears it as it does from an editor in another tab of the browser, and the greeting comes back.
      await endLive()
      await home.evaluate(() => {
        const channel = new BroadcastChannel('rbac:live-changed')
        channel.postMessage('changed')
        channel.close()
      })
      await liveCorner.waitFor({ state: 'detached', timeout: 15000 })
      await inCorner.waitFor({ timeout: 10000 })

      // Closed, it stays away on the next pages.
      await corner.getByRole('button', { name: 'Close the greeting' }).click()
      await corner.waitFor({ state: 'detached', timeout: 10000 })
      await open('/contact')
      await home.waitForTimeout(1000)
      expect((await corner.count()) === 0, 'the greeting came back to the corner after it was closed')
    } finally {
      await close()
      if (live) await endLive()
    }
  })

  await step('seasonal video: an end already past is refused; with a start to come, the home page waits for it', async () => {
    await page.goto(`${BASE}/admin/seasonal`)
    await hydrated(page)
    await page.fill('#seasonal-ends', '2020-01-01T00:00')
    await seasonalForm.getByRole('button', { name: 'Save', exact: true }).click()
    // Refused in red, closed with Esc this time: the end's box then has the keyboard, to put it right.
    await notice(page, 'That end has passed', { tone: 'problem', keep: true })
    await closeNotice(page, 'esc')
    expect(await getsKeyboard(page, 'seasonal-ends'), `after the window, “${await focused(page)}” has the keyboard, not the end`)
    await page.fill('#seasonal-ends', '')
    // The day after tomorrow, 6:00 PM in Manila.
    const later = new Date(Date.now() + 2 * 86_400_000 + 8 * 3_600_000).toISOString().slice(0, 10)
    await page.fill('#seasonal-starts', `${later}T18:00`)
    await saveSeasonal('The home page plays it from ')
    const status = await page.locator('[data-seasonal-status]').textContent()
    expect(status.trim().startsWith('Starts '), `the status says “${status.trim()}”`)
    const { home, inBanner, inBand, close } = await homePage()
    try {
      await home.locator('img[alt^="RBAC News Online"]').waitFor({ state: 'attached', timeout: 10000 })
      expect((await inBanner.count()) === 0 && (await inBand.count()) === 0, 'the home page plays the greeting before its start')
    } finally {
      await close()
    }
    return status.trim()
  })

  /** A time in Manila as the admin's date boxes take it (2026-12-14T16:25). */
  const manilaBox = (ms) => new Date(ms + 8 * 3_600_000).toISOString().slice(0, 16)
  /** A whole minute two to three minutes ahead (the boxes take minutes): the pages' clocks are moved on to it, nobody waits. */
  const minuteAhead = () => Math.ceil((Date.now() + 120_000) / 60_000) * 60_000
  /** Moves a page's clock on to a second after `at`. */
  const moveOnTo = async (home, at) => home.clock.fastForward(at - (await home.evaluate(() => Date.now())) + 1000)
  const bannerPicture = (home) => home.locator('img[alt^="RBAC News Online"]')

  await step('home page: the greeting goes at its end, by the visitor’s clock, from the banner and the corner of pages left open, and from a page kept from before', async () => {
    const ends = minuteAhead()
    await page.fill('#seasonal-starts', '')
    await page.fill('#seasonal-ends', manilaBox(ends))
    await saveSeasonal('The home page plays it until ')
    // Left open on the home page: it goes at its end, without a reload (it used to stay until the page was opened again).
    const left = await homePage({ clock: true })
    try {
      await left.inBanner.waitFor({ state: 'attached', timeout: 10000 })
      await moveOnTo(left.home, ends)
      await left.inBanner.waitFor({ state: 'detached', timeout: 5000 })
      await bannerPicture(left.home).waitFor({ state: 'attached', timeout: 5000 })
    } finally {
      await left.close()
    }
    // Carried on in the corner of the next page: it goes from there too.
    const away = await homePage({ clock: true })
    try {
      const corner = away.home.locator('aside[data-dock="greeting"]')
      await away.inBanner.waitFor({ state: 'attached', timeout: 10000 })
      await away.home.waitForFunction(() => JSON.parse(sessionStorage.getItem('rbac:seasonal-seen') ?? 'null')?.playing === true, null, { timeout: 10000 })
      await away.home.locator('a[href="/about"]:visible').first().click()
      await away.home.waitForURL((url) => url.pathname === '/about', { timeout: 15000 })
      await corner.locator(`video[aria-label="${greeting}"]`).waitFor({ timeout: 10000 })
      await moveOnTo(away.home, ends)
      await corner.waitFor({ state: 'detached', timeout: 5000 })
    } finally {
      await away.close()
    }
    // A page drawn before its end and opened after it, as the host keeps the home page for up to five
    // minutes: it comes without the greeting. (The site itself still has it on, for a minute or two.)
    expect(Date.now() < ends - 5000, 'the check was too slow: the end came before the page kept from before was opened')
    const kept = await homePage({ clock: ends + 1000 })
    try {
      await bannerPicture(kept.home).waitFor({ state: 'attached', timeout: 10000 })
      expect((await kept.inBanner.count()) === 0, 'a page drawn before the end plays the greeting after it')
    } finally {
      await kept.close()
    }
  })

  await step('home page: the greeting comes at its start, by the visitor’s clock, on a page left open, which drops it at its next check of the site once switched off', async () => {
    const starts = minuteAhead()
    await page.fill('#seasonal-starts', manilaBox(starts))
    await page.fill('#seasonal-ends', '')
    await saveSeasonal('The home page plays it from ')
    const { home, inBanner, close } = await homePage({ clock: true })
    try {
      await bannerPicture(home).waitFor({ state: 'attached', timeout: 10000 })
      expect((await inBanner.count()) === 0, 'the greeting plays before its start')
      await moveOnTo(home, starts)
      await inBanner.waitFor({ state: 'attached', timeout: 5000 })
      // Switched off in the admin: the open page hears it at its next check of the site, every 30 seconds
      // (LIVE_STATUS_SECONDS; on Netlify the answer may be up to that much older again).
      await page.uncheck('#seasonal-on')
      await saveSeasonal('Saved, switched off')
      await home.clock.fastForward(31_000)
      await inBanner.waitFor({ state: 'detached', timeout: 10000 })
      await bannerPicture(home).waitFor({ state: 'attached', timeout: 5000 })
    } finally {
      await close()
    }
  })

  await step('seasonal video: switched off, which a reload keeps', async () => {
    await page.fill('#seasonal-starts', '')
    await page.uncheck('#seasonal-on')
    await saveSeasonal('Saved, switched off')
    await page.reload()
    await hydrated(page)
    expect(!(await page.isChecked('#seasonal-on')), 'the video is still switched on after a reload')
  })

  // ── advertisers' videos ──
  const adA = named('advertiser A')
  const adB = named('advertiser B')
  const newAd = async (advertiser) => {
    await page.goto(`${BASE}/admin/ads/new`)
    await hydrated(page)
    await page.setInputFiles('input[name=videoFile]', VIDEO)
    await page.fill('#advertiser', advertiser)
    await page.getByRole('button', { name: 'Save video' }).first().click()
    await page.waitForURL(/\/admin\/ads\?saved=1/, { timeout: 30000 })
    await notice(page, 'See the Advertise page')
  }
  await step('ads: Save video, twice (with an uploaded video)', async () => {
    await newAd(adA)
    await newAd(adB)
  })

  const adOrder = async () => (await page.locator('main ol > li').allTextContents()).map((text) => (text.includes(adA) ? 'A' : text.includes(adB) ? 'B' : '')).filter(Boolean).join('')
  await step('ads: Move down, then Move up', async () => {
    await page.goto(`${BASE}/admin/ads`)
    await hydrated(page)
    const before = await adOrder()
    expect(before.length === 2, `the list shows ${before.length} of the 2 videos`)
    const top = before[0] === 'A' ? adA : adB
    await page.locator('main ol > li', { hasText: top }).getByRole('button', { name: 'Move down: later on the page' }).click()
    await page.waitForLoadState('load')
    await page.waitForFunction((was) => {
      const texts = [...document.querySelectorAll('main ol > li')].map((li) => li.textContent)
      return texts.findIndex((t) => t.includes(was)) > 0
    }, top, { timeout: 15000 })
    const moved = await adOrder()
    expect(moved === [...before].reverse().join(''), `after Move down the order is ${moved}`)
    await page.locator('main ol > li', { hasText: top }).getByRole('button', { name: 'Move up: earlier on the page' }).click()
    await page.waitForLoadState('load')
    await page.waitForFunction((was) => {
      const texts = [...document.querySelectorAll('main ol > li')].map((li) => li.textContent)
      const at = texts.findIndex((t) => t.includes(was))
      return at > -1 && texts.slice(0, at).every((t) => !t.includes('Admin check'))
    }, top, { timeout: 15000 })
    expect((await adOrder()) === before, `after Move up the order is ${await adOrder()}`)
  })

  await step('ads: Save changes, with a title', async () => {
    await page.goto(`${BASE}/admin/ads`)
    await page.locator('main ol > li', { hasText: adA }).getByRole('link', { name: 'Edit' }).click()
    await hydrated(page)
    await page.fill('#title', named('ad title'))
    await page.getByRole('button', { name: 'Save changes' }).first().click()
    await page.waitForURL(/\/admin\/ads\?saved=1/, { timeout: 20000 })
    await notice(page, 'See the Advertise page')
    expect(await page.locator('main ol > li', { hasText: named('ad title') }).count(), 'the new title is not in the list')
  })

  await step('ads: Delete this video, for both', async () => {
    for (const advertiser of [adA, adB]) {
      await page.goto(`${BASE}/admin/ads`)
      await page.locator('main ol > li', { hasText: advertiser }).getByRole('link', { name: 'Edit' }).click()
      await hydrated(page)
      await page.getByRole('button', { name: 'Delete this video' }).click()
      await page.waitForURL(/\/admin\/ads\?deleted=1/, { timeout: 20000 })
      await notice(page, 'The video is off the Advertise page.')
    }
    expect((await page.locator('main ol > li', { hasText: 'Admin check' }).count()) === 0, 'a deleted video is still listed')
  })

  // ── the window over the page ──
  await step('the window over the page: up from the press until the next page is on screen, nothing closes it before, and what was done then says so in its place, once', async () => {
    const other = await context.newPage()
    other.on('pageerror', (error) => pageErrors.push(`${other.url()}: ${error.message}`))
    other.on('console', (message) => message.type() === 'error' && pageErrors.push(`${other.url()}: ${message.text()}`))
    const busy = busyWindow(other)
    try {
      // A live put on the site, its answer held: Esc, a click beside the window or on a tab under it, and closing the tab.
      await other.goto(`${BASE}/admin/live`)
      await hydrated(other)
      const facebook = other.locator('form[aria-labelledby="facebook-heading"]')
      const tab = await other.locator('nav[aria-label="Admin"]').getByRole('link', { name: 'Seasonal video', exact: true }).boundingBox()
      let answer
      const held = new Promise((resolve) => (answer = resolve))
      const livePage = (url) => url.pathname === '/admin/live'
      await other.route(livePage, async (route) => {
        if (route.request().method() === 'POST') await held
        await route.continue().catch(() => undefined)
      })
      try {
        await facebook.locator('#facebook-url').fill('https://www.facebook.com/rbacnews/videos/1234567890123456/')
        await facebook.getByRole('button', { name: 'Put it on the site' }).click()
        await busy.waitFor({ timeout: 10000 })
        const says = await busy.locator('[data-busy-title]').textContent()
        expect(says === 'Putting the live on the site…', `the window says “${says}”`)
        // Never closed, even for a moment: a window that only opens again lets a click through meanwhile.
        await busy.evaluate((dialog) => {
          window.busyWindowClosed = 0
          dialog.addEventListener('close', () => window.busyWindowClosed++)
        })
        await other.keyboard.press('Escape')
        await other.keyboard.press('Escape')
        await other.mouse.click(6, 6)
        await other.mouse.click(tab.x + tab.width / 2, tab.y + tab.height / 2)
        await other.waitForTimeout(500)
        expect((await busy.count()) === 1, 'Esc or a click beside it closed the window')
        expect((await other.evaluate(() => window.busyWindowClosed)) === 0, 'Esc closed the window for a moment (it opened again, but a click could reach the page meanwhile)')
        expect(new URL(other.url()).pathname === '/admin/live', `a click under the window opened ${other.url()}`)
        const asked = new Promise((resolve) =>
          other.once('dialog', (dialog) => {
            resolve(dialog.type())
            void dialog.dismiss()
          }),
        )
        await other.close({ runBeforeUnload: true })
        const question = await Promise.race([asked, new Promise((resolve) => setTimeout(() => resolve('none'), 5000))])
        expect(question === 'beforeunload', `closing the tab during the save asked ${question}`)
      } finally {
        answer()
      }
      await notice(other, 'The broadcast shows on the site')
      expect((await busy.count()) === 0, 'the window stayed up after the save')
      await other.unroute(livePage)
      await facebook.getByRole('button', { name: 'End the live' }).click()
      await notice(other, 'The Facebook live comes off the site')

      // A draft saved, the list it opens held: the window stays up until the list is on screen.
      const draft = named('window over the page')
      await other.goto(`${BASE}/admin/stories/new`)
      await hydrated(other)
      await other.fill('#title', draft)
      await other.fill('#body', 'Written by the admin check, to see the window over the page.')
      await other.check('#publish-hidden')
      let open
      const opening = new Promise((resolve) => (open = resolve))
      const theList = (url) => url.pathname === '/admin' && url.searchParams.has('saved')
      await other.route(theList, async (route) => {
        await opening
        await route.continue().catch(() => undefined)
      })
      const opened = nextAddress(other, /\/admin\?saved=/)
      try {
        const saved = other.waitForResponse((response) => response.request().method() === 'POST' && new URL(response.url()).pathname === '/admin/stories/new')
        await other.getByRole('button', { name: 'Save draft' }).first().click()
        await saved
        await other.waitForTimeout(500)
        expect((await busy.count()) === 1, 'the window went before the list was on screen')
      } finally {
        open()
      }
      const id = new URL(await opened).searchParams.get('saved')
      // Once the list is on screen, what was done takes the place of the window at once; Esc closes it.
      const said = await notice(other, `“${draft}” is hidden: the site does not show it.`, { keep: true })
      expect((await busy.count()) === 0, 'the window is still up over the list')
      expect((await said.getAttribute('data-instant')) !== null, 'the window that says it was saved did not take the place of the other at once')
      await other.unroute(theList)
      await closeNotice(other, 'esc')
      // Said once: the address no longer has it, and a reload does not say it again.
      expect(!new URL(other.url()).searchParams.has('saved'), `the address still has the notice: ${other.url()}`)
      await other.reload()
      await hydrated(other)
      await other.waitForTimeout(500)
      expect((await noticeWindow(other).count()) === 0, 'the notice came back after a reload')
      // Deleted again, from its own page; this time a click beside the window closes it.
      await other.goto(`${BASE}/admin/stories/${encodeURIComponent(id)}`)
      await hydrated(other)
      other.once('dialog', (dialog) => void dialog.accept())
      await other.getByRole('button', { name: 'Delete this story' }).click()
      await other.waitForURL(/\/admin\?deleted=1/, { timeout: 20000 })
      await notice(other, 'The story is off the site and out of this list.', { keep: true })
      await closeNotice(other, 'beside')
    } finally {
      await other.close()
    }
  })

  await step('every save, upload, move and delete put up the window over the page', async () => {
    const wanted = [
      'Publishing the story…',
      'Saving the changes…',
      'Scheduling the story…',
      'Saving the draft…',
      'Hiding the story from the site…',
      'Putting the story back on the site…',
      'Putting the story out now…',
      'Cancelling the schedule…',
      'Moving the story down…',
      'Deleting the story…',
      'Saving the show…',
      'Deleting the show…',
      'Putting the live on the site…',
      'Ending the live…',
      'Uploading the video…',
      'Saving the seasonal video…',
      'Saving the video…',
      'Moving the video down…',
      'Moving the video up…',
      'Deleting the video…',
    ]
    const missing = wanted.filter((title) => !windowsSeen.has(title))
    expect(missing.length === 0, `no window for: ${missing.join(', ')}`)
    return `${wanted.length} kinds`
  })

  // ── signing out ──
  await step('Sign out, after which the admin asks to sign in again', async () => {
    await page.goto(`${BASE}/admin`)
    await page.getByRole('button', { name: 'Sign out' }).click()
    await page.waitForURL(/\/admin\/login/, { timeout: 15000 })
    await page.goto(`${BASE}/admin`)
    expect(page.url().includes('/admin/login'), `after signing out, /admin opened ${page.url()}`)
  })

  await step('no errors in the browser', async () => {
    expect(pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '))
  })
  await step('no errors from the site', async () => {
    const errors = serverLog.filter((line) => /error|unhandled|failed/i.test(line) && !/ExperimentalWarning|trace-warnings/.test(line))
    expect(errors.length === 0, errors.slice(0, 3).join(' | '))
  })
} catch (error) {
  results.push(false)
  console.log(`\nFAIL  ${error.message}`)
} finally {
  await browser?.close()
  server.kill()
  await new Promise((resolve) => (server.exitCode !== null ? resolve() : server.once('exit', resolve)))
  if (KEEP) console.log(`\nKept: ${DATA}`)
  else rmSync(DATA, { recursive: true, force: true })
}

const passed = results.filter(Boolean).length
console.log(`\n${passed} of ${results.length} admin checks passed`)
process.exit(passed === results.length && results.length > 0 ? 0 : 1)
