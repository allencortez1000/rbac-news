import { randomBytes } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { NextResponse } from 'next/server'
import { currentAdmin } from '@/lib/admin/session'
import { isReadOnlyError, saveUpload, uploadsDir, usingNetlifyBlobs } from '@/lib/admin/store'
import { slugify } from '@/lib/admin/stories'
import { NETLIFY_VIDEO_MAX_BYTES, VIDEO_MAX_BYTES, VIDEO_TYPES, looksLikeVideo } from '@/lib/admin/uploads'
import { usingSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const refuse = (status: number, error: string) => NextResponse.json({ error }, { status })

// new URL() in a try: the same answer as URL.parse, which older Node versions do not have.
function hostOf(address: string): string | null {
  try {
    return new URL(address).host
  } catch {
    return null
  }
}

const tooLarge = (max: number) =>
  max === NETLIFY_VIDEO_MAX_BYTES
    ? 'On the site on Netlify, a video can be at most 4 MB until the database’s storage is connected: make it shorter or smaller.'
    : 'The video is larger than 200 MB: make it shorter or smaller and try again.'

/**
 * Receives an advertiser's video from the admin, as the request's body (the file itself). On a
 * computer it is written to .data/uploads as it arrives, so a large video does not have to fit in
 * memory; on Netlify, whose functions take at most about 6 MB, it is kept in Netlify Blobs. The
 * admin's form shows the progress. Answers { url: "/uploads/<name>" }.
 *
 * Not used with the Supabase project: the admin's browser then sends the video straight to its
 * storage (prepareVideoUpload in src/app/admin/actions.ts).
 */
export async function POST(request: Request) {
  if (!(await currentAdmin())) return refuse(401, 'You are signed out: sign in again, then upload the video.')
  // Only the admin's own pages may send here.
  const origin = request.headers.get('origin')
  if (origin && hostOf(origin) !== request.headers.get('host')) return refuse(403, 'Refused.')
  if (usingSupabase()) return refuse(409, 'This site now sends videos straight to its database’s storage: reload the page, then choose the video again.')

  const blobs = usingNetlifyBlobs()
  const max = blobs ? NETLIFY_VIDEO_MAX_BYTES : VIDEO_MAX_BYTES
  const extension = VIDEO_TYPES[(request.headers.get('content-type') ?? '').split(';')[0].trim()]
  if (!extension) return refuse(415, 'The video must be an MP4 or WebM file. Save or export it as MP4 first.')
  const length = Number(request.headers.get('content-length') ?? 0)
  if (length > max) return refuse(413, tooLarge(max))
  if (!request.body) return refuse(400, 'No video was sent.')

  const given = decodeURIComponent(request.headers.get('x-file-name') ?? '').replace(/\.[^.]*$/, '')
  const name = `${slugify(given).slice(0, 50) || 'video'}-${randomBytes(4).toString('hex')}.${extension}`
  const notVideo = () => refuse(415, 'That file is not a video the site can play. Save or export it as MP4 and try again.')

  if (blobs) {
    const data = new Uint8Array(await request.arrayBuffer())
    if (data.length > max) return refuse(413, tooLarge(max))
    if (!looksLikeVideo(data.subarray(0, 12), extension)) return notVideo()
    try {
      await saveUpload(name, data)
    } catch (error) {
      console.error('[admin] video upload failed', error)
      return refuse(500, 'The upload stopped before the end. Try again.')
    }
    return NextResponse.json({ url: `/uploads/${name}` })
  }

  const file = path.join(uploadsDir(), name)
  const partial = `${file}.part`
  let received = 0
  let head: Buffer | null = Buffer.alloc(0)
  const check = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      received += chunk.length
      if (received > max) return done(new Error('too-large'))
      if (head) {
        head = Buffer.concat([head, chunk])
        if (head.length >= 12) {
          if (!looksLikeVideo(head, extension)) return done(new Error('not-video'))
          head = null
        }
      }
      done(null, chunk)
    },
  })

  try {
    await mkdir(uploadsDir(), { recursive: true })
    await pipeline(Readable.fromWeb(request.body as Parameters<typeof Readable.fromWeb>[0]), check, createWriteStream(partial))
    if (head) throw new Error('not-video')
    await rename(partial, file)
  } catch (error) {
    await rm(partial, { force: true }).catch(() => undefined)
    const reason = error instanceof Error ? error.message : ''
    if (reason === 'too-large') return refuse(413, tooLarge(max))
    if (reason === 'not-video') return notVideo()
    if (isReadOnlyError(error))
      return refuse(503, 'This copy of the site cannot keep files: upload the video on a computer that runs the site with npm run dev or npm start, until the database is connected.')
    console.error('[admin] video upload failed', error)
    return refuse(500, 'The upload stopped before the end. Try again.')
  }
  return NextResponse.json({ url: `/uploads/${name}` })
}
