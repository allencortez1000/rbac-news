import { revalidatePath } from 'next/cache'
import { NextResponse, type NextRequest } from 'next/server'
import { parseBody } from 'next-sanity/webhook'

/**
 * Sanity webhook: publishing in the Studio refreshes the site at once instead of after the
 * five-minute cache. The request must be signed with SANITY_REVALIDATE_SECRET.
 * The site is small, so every page is refreshed rather than working out which ones changed.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.SANITY_REVALIDATE_SECRET
  if (!secret) return NextResponse.json({ revalidated: false, error: 'SANITY_REVALIDATE_SECRET is not set.' }, { status: 503 })
  try {
    const { isValidSignature, body } = await parseBody<{ _type?: string }>(request, secret)
    if (!isValidSignature) return NextResponse.json({ revalidated: false, error: 'Invalid signature.' }, { status: 401 })
    revalidatePath('/', 'layout')
    for (const path of ['/feed.xml', '/sitemap.xml', '/news-sitemap.xml', '/search-index.json']) revalidatePath(path)
    return NextResponse.json({ revalidated: true, type: body?._type ?? null })
  } catch (error) {
    console.error('[revalidate] could not process the webhook', error)
    return NextResponse.json({ revalidated: false, error: 'Could not process the request.' }, { status: 500 })
  }
}
