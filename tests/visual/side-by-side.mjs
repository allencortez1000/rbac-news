// Put the same region of the reference and the rebuild next to each other, scaled down, so a
// difference can be looked at instead of guessed from the diff image.
//
// Usage: node tests/visual/side-by-side.mjs <template> <width> <y> <height> [out.jpg] [scale=0.5] [refY=y]
//   reference/screens/<template>@<width>.png on the left,
//   tests/visual/__diff__/<template>@<width>.rebuild.png on the right (run compare.mjs first).
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const [template, w, y, h, out = path.join(ROOT, 'tests', 'visual', '__diff__', `${template}@${w}.side.jpg`), scale = '0.5', refY] = process.argv.slice(2)
if (!template || !w || y === undefined || !h) {
  console.error('usage: node tests/visual/side-by-side.mjs <template> <width> <y> <height> [out.jpg] [scale] [refY]')
  process.exit(1)
}
const refFile = path.join(ROOT, 'reference', 'screens', `${template}@${w}.png`)
const newFile = path.join(ROOT, 'tests', 'visual', '__diff__', `${template}@${w}.rebuild.png`)
const W = Math.round(+w * +scale)
const H = Math.round(+h * +scale)
const src = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64')
const pane = (f, top) =>
  `<div style="width:${W}px;height:${H}px;overflow:hidden;position:relative;background:#f0f"><img src="${src(f)}" style="position:absolute;left:0;top:${-Math.round(+top * +scale)}px;width:${W}px"></div>`
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: W * 2 + 12, height: H } })
await page.setContent(`<body style="margin:0;display:flex;gap:12px;background:#0f0">${pane(refFile, refY ?? y)}${pane(newFile, y)}</body>`)
await page.waitForTimeout(400)
await page.screenshot({ path: out, type: 'jpeg', quality: 80 })
await browser.close()
console.log(out)
