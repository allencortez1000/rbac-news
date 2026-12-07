import { getArticleSummaries, getSiteSettings } from '@/lib/content'
import { buildRss, rssResponse } from '@/lib/server/rss'
import { SITE_NAME } from '@/lib/site'

export const revalidate = 300

const MAX_ITEMS = 50

/** The site-wide RSS feed: the newest stories from every section. */
export async function GET() {
  const [articles, site] = await Promise.all([getArticleSummaries(), getSiteSettings()])
  return rssResponse(buildRss({ title: SITE_NAME, path: '/', feedPath: '/feed.xml', description: site.tagline, articles: articles.slice(0, MAX_ITEMS) }))
}
