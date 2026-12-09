import type { MetadataRoute } from 'next'
import { getArticleSummaries, getAuthors, getPrograms, getTags } from '@/lib/content'
import { currentTime } from '@/lib/now'
import { SECTIONS } from '@/lib/sections'
import { SITE_URL } from '@/lib/site'

export const revalidate = 300

type Entry = MetadataRoute.Sitemap[number]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = currentTime()
  const [articles, programs, tags, authors] = await Promise.all([getArticleSummaries(), getPrograms(), getTags(), getAuthors()])
  const page = (path: string, changeFrequency: Entry['changeFrequency'], priority: number, lastModified: Date | string = now): Entry => ({
    url: `${SITE_URL}${path}`,
    lastModified,
    changeFrequency,
    priority,
  })
  return [
    page('/', 'hourly', 1),
    ...SECTIONS.map((section) => page(`/${section}`, 'hourly', 0.9)),
    page('/live', 'hourly', 0.8),
    page('/shows', 'weekly', 0.8),
    page('/advertise', 'monthly', 0.7),
    page('/about', 'monthly', 0.5),
    page('/editorial-policy', 'yearly', 0.3),
    page('/contact', 'monthly', 0.5),
    page('/privacy', 'yearly', 0.2),
    page('/terms', 'yearly', 0.2),
    ...articles.map((a) => page(`/${a.section}/${a.slug}`, 'daily', 0.8, a.updatedAt ?? a.publishedAt)),
    ...programs.map((p) => page(`/shows/${p.slug}`, 'weekly', 0.6)),
    ...tags.map((t) => page(`/topic/${t.slug}`, 'daily', 0.4)),
    ...authors.map((a) => page(`/author/${a.slug}`, 'weekly', 0.4)),
  ]
}
