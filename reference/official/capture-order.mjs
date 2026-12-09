// The order, dates and categories of the posts on https://rbacnews.com/news, read by paging
// through its blog list (read-only: it only clicks the list's own page numbers).
//
// Usage: node reference/official/capture-order.mjs   → writes order.json
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const browser = await chromium.launch({ channel: 'chrome' })
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-PH', timezoneId: 'Asia/Manila' })).newPage()
await page.goto('https://rbacnews.com/news', { waitUntil: 'networkidle', timeout: 45000 })

const readCards = () =>
  page.evaluate(() => {
    const cards = []
    for (const h of document.querySelectorAll('h3')) {
      const link = h.closest('a') || h.parentElement?.querySelector('a') || h.closest('[class]')?.querySelector('a')
      // climb to the smallest ancestor that also holds the category and the date line
      let box = h.parentElement
      for (let i = 0; i < 6 && box && !/\d+\/\d+\/\d{4}/.test(box.innerText); i++) box = box.parentElement
      const text = (box?.innerText || '').split('\n').map((s) => s.trim()).filter(Boolean)
      const href = (box?.querySelector('a[href]') || link)?.href || null
      const img = box?.querySelector('img')
      cards.push({ title: h.innerText.trim(), href, lines: text, image: img?.currentSrc || img?.src || null })
    }
    return cards
  })

const all = []
const seen = new Set()
for (let pageNo = 1; pageNo <= 40; pageNo++) {
  await page.waitForTimeout(700)
  const cards = await readCards()
  const fresh = cards.filter((c) => c.href && !seen.has(c.href))
  if (!fresh.length) break
  for (const card of fresh) {
    seen.add(card.href)
    all.push({ page: pageNo, ...card })
  }
  console.log(`page ${pageNo}: ${fresh.length} posts`)
  // the list's "next" control is the last arrow button in the pager
  const next = page.locator('button[aria-label*="ext" i], a[aria-label*="ext" i]').last()
  if (!(await next.count())) {
    const number = page.locator(`button:text-is("${pageNo + 1}"), a:text-is("${pageNo + 1}")`).first()
    if (!(await number.count())) break
    await number.click()
  } else {
    if (await next.isDisabled().catch(() => false)) break
    await next.click()
  }
}
await browser.close()
fs.writeFileSync(path.join(HERE, 'order.json'), JSON.stringify(all, null, 1))
console.log(all.length, 'posts in order')
