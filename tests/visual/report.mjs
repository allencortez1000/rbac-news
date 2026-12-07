// Write reports/ui-match.md from a compare.mjs JSON result.
//
// Usage:
//   node tests/visual/compare.mjs --json=tests/visual/__diff__/results.json
//   node tests/visual/report.mjs tests/visual/__diff__/results.json
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const input = process.argv[2] || path.join(ROOT, 'tests', 'visual', '__diff__', 'results.json')
const results = JSON.parse(fs.readFileSync(input, 'utf8'))
const index = JSON.parse(fs.readFileSync(path.join(ROOT, 'reference', 'index.json'), 'utf8'))

const masksDir = path.join(ROOT, 'tests', 'visual', 'masks')
const masks = {}
for (const file of fs.existsSync(masksDir) ? fs.readdirSync(masksDir).filter((f) => f.endsWith('.json')) : []) {
  for (const [template, selectors] of Object.entries(JSON.parse(fs.readFileSync(path.join(masksDir, file), 'utf8')))) {
    masks[template] = [...(masks[template] || []), ...selectors]
  }
}

const rows = results.map((r) => {
  if (r.error) return `| ${r.name} | \`${index.templates[r.name]}\` | ${r.width} | error | | FAIL |`
  const pass = r.diff <= 0.02 && r.refHeight === r.height
  const height = r.refHeight === r.height ? `${r.height}` : `${r.refHeight} → ${r.height}`
  return `| ${r.name} | \`${index.templates[r.name]}\` | ${r.width} | ${(r.diff * 100).toFixed(2)} % | ${height} | ${pass ? 'pass' : 'FAIL'} |`
})
const passed = results.filter((r) => !r.error && r.diff <= 0.02 && r.refHeight === r.height).length

const md = `# UI match: rebuild against the live site

Generated ${new Date().toISOString().slice(0, 10)} by \`tests/visual/report.mjs\` from \`tests/visual/compare.mjs\`.

Reference: full-page screenshots of https://rbac-news.netlify.app taken on 2026-12-07
(\`reference/screens/\`). Rebuild: this repo's production build with the clock frozen at the reference time
(\`NEXT_PUBLIC_RBAC_FIXED_NOW=2026-12-07T05:47:15.445Z\`). Pass: at most 2.00 % of pixels differ
(pixelmatch, threshold 0.1, anti-aliasing ignored) and the page height is identical.

**${passed} of ${results.length} pass.**

| Template | Route | Width | Diff | Height (px) | Result |
|---|---|---|---|---|---|
${rows.join('\n')}

## Masked regions

Blanked in both images because they change with the real clock rather than with the code:

- every \`<time>\` element (relative times such as "42 min ago")
- the breaking-news marquee (\`.marquee\`), which scrolls continuously
${Object.entries(masks)
  .map(([t, sel]) => `- ${t}: ${sel.map((s) => `\`${s}\``).join(', ')}`)
  .join('\n')}

## Deliberate differences

- None in the rendering. The brand assets (logo, icons) are the owner's and are kept.
- \`/api/articles\` is no longer cached by the CDN without its query string (a bug on the live site).
- Vercel Web Analytics loads only when \`NEXT_PUBLIC_ANALYTICS=vercel\` (it cannot report on Netlify).
`
fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true })
fs.writeFileSync(path.join(ROOT, 'reports', 'ui-match.md'), md)
console.log(`reports/ui-match.md: ${passed}/${results.length} pass`)
