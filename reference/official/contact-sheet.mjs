// A contact sheet of the downloaded pictures, to look at them all at once.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
const HERE = path.dirname(fileURLToPath(import.meta.url))
const files = JSON.parse(fs.readFileSync(path.join(HERE, 'images.json'), 'utf8')).filter((f) => !f.error)
const W = 200, H = 168, COLS = 8
const rows = Math.ceil(files.length / COLS)
const tiles = await Promise.all(files.map(async (f, i) => ({
  input: await sharp(path.join(HERE, 'images', f.file)).resize(W - 6, H - 6, { fit: 'contain', background: '#e5e7eb' }).jpeg({ quality: 70 }).toBuffer(),
  left: (i % COLS) * W + 3, top: Math.floor(i / COLS) * H + 3,
})))
await sharp({ create: { width: COLS * W, height: rows * H, channels: 3, background: '#ffffff' } }).composite(tiles).jpeg({ quality: 72 }).toFile(path.join(HERE, 'contact-sheet.jpg'))
console.log('ok', files.length)
