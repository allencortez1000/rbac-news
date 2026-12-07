import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'

/** Only same-site paths: "/news/some-story", never "//elsewhere.example". */
function safePath(value: string | null): string {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/'
}

/**
 * Turn on draft mode so unpublished Sanity content shows on the site.
 * GET /api/preview?secret=…&redirect=/news/some-story
 */
export async function GET(request: NextRequest) {
  const secret = process.env.SANITY_PREVIEW_SECRET
  const params = request.nextUrl.searchParams
  if (!secret || params.get('secret') !== secret) return new Response('Invalid preview secret', { status: 401 })
  ;(await draftMode()).enable()
  redirect(safePath(params.get('redirect') ?? params.get('slug')))
}
