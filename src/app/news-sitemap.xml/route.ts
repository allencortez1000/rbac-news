import { getArticleSummaries } from '@/lib/content'
import { currentTime } from '@/lib/now'
import { escapeXml } from '@/lib/server/rss'
import { SITE_NAME, SITE_URL } from '@/lib/site'

export const revalidate = 300

// Google News only reads stories from the last two days.
const WINDOW_MS = 48 * 60 * 60 * 1000

/** The Google News sitemap: every story published in the last 48 hours. */
export async function GET() {
  const cutoff = currentTime().getTime() - WINDOW_MS
  const recent = (await getArticleSummaries()).filter((a) => new Date(a.publishedAt).getTime() > cutoff)
  const urls = recent.map((article) =>
    [
      '<url>',
      `  <loc>${SITE_URL}/${article.section}/${article.slug}</loc>`,
      '  <news:news>',
      `    <news:publication><news:name>${escapeXml(SITE_NAME)}</news:name><news:language>en</news:language></news:publication>`,
      `    <news:publication_date>${article.publishedAt}</news:publication_date>`,
      `    <news:title>${escapeXml(article.title)}</news:title>`,
      ...(article.tags.length ? [`    <news:keywords>${escapeXml(article.tags.map((t) => t.name).join(', '))}</news:keywords>`] : []),
      '  </news:news>',
      '</url>',
    ].join('\n'),
  )
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">',
    ...urls,
    '</urlset>',
  ].join('\n')
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=300' } })
}
