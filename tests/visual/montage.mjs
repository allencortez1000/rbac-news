// Put several screenshots side by side in one image, to look at many pages at once.
// Usage: node tests/visual/montage.mjs <out.jpg> <columnWidth> <maxHeight> <shot.jpg> [shot.jpg ...]
import path from 'node:path'
import sharp from 'sharp'

const [out, widthArg, maxArg, ...files] = process.argv.slice(2)
const width = Number(widthArg)
const maxHeight = Number(maxArg)
const tiles = []
for (const file of files) {
  let image = sharp(file).resize({ width })
  const { height } = await sharp(await image.toBuffer()).metadata()
  if (height > maxHeight) image = sharp(await image.toBuffer()).extract({ left: 0, top: 0, width, height: maxHeight })
  tiles.push(await image.jpeg({ quality: 80 }).toBuffer())
}
const gap = 12
const metas = await Promise.all(tiles.map((t) => sharp(t).metadata()))
const total = Math.max(...metas.map((m) => m.height))
await sharp({ create: { width: files.length * (width + gap) + gap, height: total + gap * 2, channels: 3, background: '#8a8f99' } })
  .composite(tiles.map((input, i) => ({ input, left: gap + i * (width + gap), top: gap })))
  .jpeg({ quality: 80 })
  .toFile(out)
console.log(path.resolve(out))
