// next/image loader. No image optimisation runs on the server:
// - story and station pictures in /stories/ and /media/ were sized when the content was built (see
//   LOCAL_WIDTHS), so the loader picks the smallest file that covers the requested width;
// - Unsplash and the Sanity CDN resize on request.
interface LoaderArgs {
  src: string
  width: number
  quality?: number
}

// Each story and station picture exists as WebP at 480, 800, 1280 and 1920 px (and as a 1920 px .jpg).
const LOCAL_WIDTHS = [480, 800, 1280, 1920]

export default function imageLoader({ src, width, quality }: LoaderArgs): string {
  if ((src.startsWith('/stories/') || src.startsWith('/media/') || src.startsWith('/shows/')) && src.endsWith('.jpg')) {
    const fit = LOCAL_WIDTHS.find((w) => width <= w)
    return `${src.slice(0, -4)}-${fit ?? 1920}.webp`
  }
  const q = quality ?? 72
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

/** True for a picture taller than it is wide: it is shown whole on a backdrop instead of cropped. */
export function isPortrait(image: { width?: number | null; height?: number | null } | null | undefined): boolean {
  return Boolean(image?.width && image?.height && image.height > image.width * 1.05)
}
