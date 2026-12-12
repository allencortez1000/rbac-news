/**
 * Files uploaded in the admin (pictures and advertisers' videos), served at /uploads/<name>: kept
 * in the Supabase project's storage (the bucket "uploads"), or without it in .data/uploads (on
 * Netlify, Netlify Blobs). No import, so the tests and the admin's pages in the browser can load
 * this file as it is (tests/admin.test.mjs).
 */

export const PICTURE_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }
export const PICTURE_MAX_BYTES = 4 * 1024 * 1024

/** MP4 and WebM: what every browser plays. */
export const VIDEO_TYPES: Record<string, string> = { 'video/mp4': 'mp4', 'video/webm': 'webm' }
export const VIDEO_MAX_BYTES = 200 * 1024 * 1024
/** On Netlify, whose functions take a request of about 6 MB at most, until the database's storage takes the uploads. */
export const NETLIFY_VIDEO_MAX_BYTES = 4 * 1024 * 1024
/** The seasonal greeting video (the head's review, R7): 50 MB at most, wherever the site keeps it. */
export const SEASONAL_VIDEO_MAX_BYTES = 50 * 1024 * 1024

/**
 * How long browsers and the CDN of the Supabase storage keep a file, in seconds. An hour (the
 * storage's default): on Supabase's Free plan the CDN is not told when a file is deleted, so a
 * deleted picture or video stops being served within about an hour.
 */
export const STORAGE_CACHE_SECONDS = 3600

/** What each kind of upload is served as. */
export const SERVED_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  mp4: 'video/mp4',
  webm: 'video/webm',
}

/** An upload's name: small letters, numbers and dashes, and a known extension. */
export const UPLOAD_NAME = /^[a-z0-9-]+\.(jpg|png|webp|gif|mp4|webm)$/

/** The name of an upload from its address (/uploads/<name>), or null for any other address. */
export function uploadName(url: string | null | undefined): string | null {
  const match = /^\/uploads\/([^/]+)$/.exec(url ?? '')
  return match && UPLOAD_NAME.test(match[1]) ? match[1] : null
}

// The boxes an MP4 file may start with.
const MP4_BOXES = new Set(['ftyp', 'moov', 'mdat', 'free', 'skip', 'wide'])

/** Whether the first bytes of a file are those of a video of this kind (so nothing else is kept under a video's name). */
export function looksLikeVideo(head: Uint8Array, extension: string): boolean {
  if (extension === 'webm') return head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3
  if (extension === 'mp4') return head.length >= 8 && MP4_BOXES.has(String.fromCharCode(head[4], head[5], head[6], head[7]))
  return false
}

/**
 * The part of a file a Range header asks for ("bytes=0-", "bytes=100-199", "bytes=-500"): null
 * for no or an unknown header (send the whole file), "unsatisfiable" for one outside the file.
 * Browsers ask for parts of a video to start it and to jump within it.
 */
export function byteRange(header: string | null, size: number): { start: number; end: number } | 'unsatisfiable' | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? '')
  if (!match || (!match[1] && !match[2])) return null
  let start: number
  let end: number
  if (!match[1]) {
    // The last N bytes.
    start = Math.max(0, size - Number(match[2]))
    end = size - 1
  } else {
    start = Number(match[1])
    end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  }
  if (start >= size || end < start) return 'unsatisfiable'
  return { start, end }
}
