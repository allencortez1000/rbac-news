// Download the original uploads behind every picture on the official site (the client's own
// files on the builder's CDN) into reference/official/images/, and record their sizes.
//
// Usage: node reference/official/fetch-images.mjs   → images/*, images.json
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.join(HERE, 'images')
fs.mkdirSync(OUT, { recursive: true })

// https://assets.zyrosite.com/cdn-cgi/image/<transform>/<site>/<file>  →  https://assets.zyrosite.com/<site>/<file>
const originOf = (url) => url.replace(/\/cdn-cgi\/image\/[^/]+\//, '/')

const wanted = new Map() // origin → { pages: Set, alts: Set }
for (const file of fs.readdirSync(path.join(HERE, 'pages'))) {
  const page = JSON.parse(fs.readFileSync(path.join(HERE, 'pages', file), 'utf8'))
  const urls = [page.ogImage, ...page.images.map((i) => i.src), ...page.backgrounds.flatMap((b) => [...b.matchAll(/url\("?([^")]+)"?\)/g)].map((m) => m[1]))]
  for (const url of urls) {
    if (!url || !url.includes('assets.zyrosite.com')) continue
    const origin = originOf(url)
    const entry = wanted.get(origin) || { pages: new Set(), alts: new Set() }
    entry.pages.add(page.route)
    const alt = page.images.find((i) => i.src === url)?.alt
    if (alt) entry.alts.add(alt)
    wanted.set(origin, entry)
  }
}

const results = []
for (const [origin, entry] of wanted) {
  const name = decodeURIComponent(origin.split('/').pop())
  const target = path.join(OUT, name)
  try {
    if (!fs.existsSync(target)) {
      const response = await fetch(origin, { headers: { 'user-agent': 'Mozilla/5.0' } })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      fs.writeFileSync(target, Buffer.from(await response.arrayBuffer()))
      await new Promise((r) => setTimeout(r, 150))
    }
    const meta = await sharp(target).metadata()
    results.push({ file: name, origin, width: meta.width, height: meta.height, format: meta.format, bytes: fs.statSync(target).size, pages: [...entry.pages], alts: [...entry.alts] })
    console.log(String(meta.width).padStart(5), 'x', String(meta.height).padEnd(5), String(Math.round(fs.statSync(target).size / 1024)).padStart(5), 'KB', name.slice(0, 60), `(${entry.pages.size} pages)`)
  } catch (error) {
    results.push({ file: name, origin, error: String(error), pages: [...entry.pages] })
    console.log('ERR', name, String(error).slice(0, 100))
  }
}
fs.writeFileSync(path.join(HERE, 'images.json'), JSON.stringify(results, null, 1))
console.log(results.length, 'files')
