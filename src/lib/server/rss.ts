import { currentTime } from '../now'
import { SECTION_LABELS } from '../sections'
import { croppedImageUrl } from '../seo'
import { SITE_URL } from '../site'
import type { ArticleSummary } from '../content/types'

/** Escape text for XML element content and attribute values. */
export function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

interface RssInput {
  title: string
  /** Site path the feed describes: "/" or "/news". */
  path: string
  /** Site path of the feed itself: "/feed.xml". */
  feedPath: string
  description: string
  articles: ArticleSummary[]
}

/** An RSS 2.0 document with Dublin Core authors and Media RSS images. */
export function buildRss({ title, path, feedPath, description, articles }: RssInput): string {
  const link = `${SITE_URL}${path}`
  const items = articles.map((article) => {
    const url = `${SITE_URL}/${article.section}/${article.slug}`
    const categories = [SECTION_LABELS[article.section], ...article.tags.map((t) => t.name)]
    return [
      '<item>',
      `  <title>${escapeXml(article.title)}</title>`,
      `  <link>${url}</link>`,
      `  <guid isPermaLink="true">${url}</guid>`,
      `  <pubDate>${new Date(article.publishedAt).toUTCString()}</pubDate>`,
      `  <dc:creator>${escapeXml(article.author.name)}</dc:creator>`,
      ...categories.map((c) => `  <category>${escapeXml(c)}</category>`),
      `  <description>${escapeXml(article.dek)}</description>`,
      ...(article.heroImage?.url ? [`  <media:content url="${escapeXml(croppedImageUrl(article.heroImage.url, 1200, 675))}" medium="image" />`] : []),
      '</item>',
    ].join('\n')
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">',
    '<channel>',
    `  <title>${escapeXml(title)}</title>`,
    `  <link>${link}</link>`,
    `  <atom:link href="${SITE_URL}${feedPath}" rel="self" type="application/rss+xml" />`,
    `  <description>${escapeXml(description)}</description>`,
    '  <language>en-ph</language>',
    `  <lastBuildDate>${currentTime().toUTCString()}</lastBuildDate>`,
    `  <image><url>${SITE_URL}/brand/logo-512.png</url><title>${escapeXml(title)}</title><link>${link}</link></image>`,
    ...items,
    '</channel>',
    '</rss>',
  ].join('\n')
}

export function rssResponse(xml: string): Response {
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  })
}
