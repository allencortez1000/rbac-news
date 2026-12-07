// next/image loader. Unsplash and the Sanity CDN resize on request, so no image optimisation
// runs on the server. Produces the same URLs as the live site, e.g.
//   https://images.unsplash.com/photo-…?w=768&q=72&auto=format&fit=crop&crop=entropy
interface LoaderArgs {
  src: string
  width: number
  quality?: number
}

export default function imageLoader({ src, width, quality }: LoaderArgs): string {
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
    // Relative paths such as /brand/logo.svg are served as they are.
    return src
  }
}

/** CSS object-position from a Sanity image hotspot, if the image has one. */
export function objectPosition(image: { hotspot?: { x: number; y: number } } | null | undefined): string | undefined {
  if (!image?.hotspot) return undefined
  return `${Math.round(image.hotspot.x * 100)}% ${Math.round(image.hotspot.y * 100)}%`
}
