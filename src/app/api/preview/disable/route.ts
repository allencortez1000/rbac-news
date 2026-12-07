import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'

/** Leave draft mode: GET /api/preview/disable?redirect=/news/some-story */
export async function GET(request: NextRequest) {
  ;(await draftMode()).disable()
  const target = request.nextUrl.searchParams.get('redirect')
  redirect(target && target.startsWith('/') && !target.startsWith('//') ? target : '/')
}
