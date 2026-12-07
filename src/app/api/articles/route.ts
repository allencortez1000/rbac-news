import { NextResponse, type NextRequest } from 'next/server'
import { getArticles } from '@/lib/content'
import { isSection, type Section } from '@/lib/sections'

// Always answered fresh. The live site let Netlify cache this route without looking at the
// query string, so filtered requests could come back with the wrong list.
export const dynamic = 'force-dynamic'

const MAX_LIMIT = 50

/** GET /api/articles?section=&tag=&author=&offset=&limit= */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const section = params.get('section') ?? undefined
  const offset = Math.max(0, Number.parseInt(params.get('offset') ?? '0', 10) || 0)
  const limitParam = Number.parseInt(params.get('limit') ?? '', 10)
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, MAX_LIMIT) : undefined
  if (section && !isSection(section)) {
    return NextResponse.json({ items: [], total: 0 })
  }
  const result = await getArticles({
    section: section as Section | undefined,
    tag: params.get('tag') ?? undefined,
    author: params.get('author') ?? undefined,
    offset,
    limit,
  })
  return NextResponse.json(result)
}
