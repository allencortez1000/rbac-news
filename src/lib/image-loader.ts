// next/image loader. No image optimisation runs on the server:
// - story and station pictures in /stories/ and /media/ were sized when the content was built (see
//   LOCAL_WIDTHS), so the loader picks the smallest file that covers the requested width;
// - Unsplash and the Sanity CDN resize on request;
// - pictures uploaded in the admin (in the Supabase storage, or under /uploads/ without it) are
//   resized on request by Netlify's image CDN, on Netlify (NEXT_PUBLIC_IMAGE_CDN, next.config.ts),
//   which also sends WebP or AVIF to browsers that take them. An upload of up to 4 MB otherwise
//   went out whole, even into a small card. Elsewhere (the developer's computer) they go as they are.
interface LoaderArgs {
  src: string
  width: number
  quality?: number
}

// Each story and station picture exists as WebP at 480, 800, 1280 and 1920 px (and as a 1920 px .jpg).
const LOCAL_WIDTHS = [480, 800, 1280, 1920]

const IMAGE_CDN = process.env.NEXT_PUBLIC_IMAGE_CDN === '1'
const STORAGE_PICTURE = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\//

/** An upload from the admin that the image CDN can resize (a GIF keeps its frames as it is). */
function resizableUpload(src: string): boolean {
  return (src.startsWith('/uploads/') || STORAGE_PICTURE.test(src)) && !/\.gif($|\?)/i.test(src)
}

export default function imageLoader({ src, width, quality }: LoaderArgs): string {
  if ((src.startsWith('/stories/') || src.startsWith('/media/') || src.startsWith('/shows/')) && src.endsWith('.jpg')) {
    const fit = LOCAL_WIDTHS.find((w) => width <= w)
    return `${src.slice(0, -4)}-${fit ?? 1920}.webp`
  }
  const q = quality ?? 72
  if (IMAGE_CDN && resizableUpload(src)) return `/.netlify/images?url=${encodeURIComponent(src)}&w=${width}&q=${q}`
  try {
    const url = new URL(src)
    if (url.hostname === 'images.unsplash.com') {
      url.searchParams.set('w', String(width))
      url.searchParams.set('q', String(q))
      url.searchParams.set('auto', 'format')
      url.searchParams.set('fit', 'crop')
      if (!url.searchParams.has('crop')) url.searchParams.set('crop', 'entropy')
      return url.toString()
    }
    if (url.hostname === 'cdn.sanity.io') {
      url.searchParams.set('w', String(width))
      url.searchParams.set('q', String(q))
      url.searchParams.set('auto', 'format')
      url.searchParams.set('fit', 'max')
      return url.toString()
    }
    return src
  } catch {
    // Other relative paths, such as /brand/logo.svg and /media/studio.jpg, are served as they are.
    return src
  }
}

/** CSS object-position from a Sanity image hotspot, if the image has one. */
export function objectPosition(image: { hotspot?: { x: number; y: number } } | null | undefined): string | undefined {
  if (!image?.hotspot) return undefined
  return `${Math.round(image.hotspot.x * 100)}% ${Math.round(image.hotspot.y * 100)}%`
}

/** The photo modes chosen in the admin (the head's review, R6), kept as the picture's `crop`. */
export const PORTRAIT_CROP = '3:4'
export const LANDSCAPE_CROP = '3:2'

/** True for a picture taller than it is wide, from its pixel size. */
export function isTall(image: { width?: number | null; height?: number | null } | null | undefined): boolean {
  return Boolean(image?.width && image?.height && image.height > image.width * 1.05)
}

/**
 * True for a picture shown whole (over a blurred copy of itself) instead of cropped to its frame:
 * one set to Portrait in the admin, or, without a mode, one taller than it is wide. A picture set
 * to Landscape fills its frame.
 */
export function isPortrait(image: { crop?: string | null; width?: number | null; height?: number | null } | null | undefined): boolean {
  if (image?.crop === PORTRAIT_CROP) return true
  if (image?.crop === LANDSCAPE_CROP) return false
  return isTall(image)
}
