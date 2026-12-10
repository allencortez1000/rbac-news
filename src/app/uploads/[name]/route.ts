import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { readUploadBlob, uploadsDir, usingNetlifyBlobs } from '@/lib/admin/store'
import { SERVED_TYPES, UPLOAD_NAME, byteRange } from '@/lib/admin/uploads'

export const dynamic = 'force-dynamic'

const stream = (file: string, options?: { start: number; end: number }) => Readable.toWeb(createReadStream(file, options)) as unknown as ReadableStream

/**
 * A picture or video uploaded in the admin: from .data/uploads, or on Netlify from Netlify Blobs
 * (see src/lib/admin/store.ts). Videos are sent in parts as the browser asks (Range), so they
 * start at once and can be scrubbed.
 */
export async function GET(request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params
  if (!UPLOAD_NAME.test(name)) return new Response('Not found', { status: 404 })

  // From Netlify Blobs: small files (at most a few MB there), read whole.
  let data: Uint8Array<ArrayBuffer> | null = null
  let size: number
  if (usingNetlifyBlobs()) {
    data = await readUploadBlob(name)
    if (!data) return new Response('Not found', { status: 404 })
    size = data.length
  } else {
    try {
      size = (await stat(path.join(uploadsDir(), name))).size
    } catch {
      return new Response('Not found', { status: 404 })
    }
  }
  const file = path.join(uploadsDir(), name)
  const part = (range?: { start: number; end: number }) =>
    data ? (range ? data.slice(range.start, range.end + 1) : data) : stream(file, range)

  const headers: Record<string, string> = {
    'Content-Type': SERVED_TYPES[name.slice(name.lastIndexOf('.') + 1)],
    // The name of an upload is never reused, so it can be kept for good.
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
  }
  const range = byteRange(request.headers.get('range'), size)
  if (range === 'unsatisfiable') return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${size}` } })
  if (range) return new Response(part(range), { status: 206, headers: { ...headers, 'Content-Range': `bytes ${range.start}-${range.end}/${size}` } })
  // No Content-Length: Next.js leaves it out of a route's answer; Content-Range gives browsers the size.
  return new Response(part(), { headers })
}
