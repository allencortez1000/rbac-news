import { getArticles } from '@/lib/content'
import { SECTIONS, SECTION_LABELS, isSection } from '@/lib/sections'
import { buildRss, rssResponse } from '@/lib/server/rss'
import { SITE_NAME } from '@/lib/site'

export const revalidate = 300

const MAX_ITEMS = 50

export function generateStaticParams() {
  return SECTIONS.map((section) => ({ section }))
}

/** One section's RSS feed: /news/feed.xml, /entertainment/feed.xml, /sports/feed.xml. */
export async function GET(_request: Request, { params }: { params: Promise<{ section: string }> }) {
  const { section } = await params
  if (!isSection(section)) return new Response('Not found', { status: 404 })
  const label = SECTION_LABELS[section]
  const { items } = await getArticles({ section, limit: MAX_ITEMS })
  return rssResponse(
    buildRss({
      title: `${SITE_NAME} · ${label}`,
      path: `/${section}`,
      feedPath: `/${section}/feed.xml`,
      description: `${label} from ${SITE_NAME}.`,
      articles: items,
    }),
  )
}
