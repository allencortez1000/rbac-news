import type { ArticleSummary } from '@/lib/content/types'

/** The newest stories across the site, the open one left out. `all` is newest first. */
export function latestStories(all: ArticleSummary[], current: ArticleSummary, count = 5): ArticleSummary[] {
  return all.filter((a) => a._id !== current._id).slice(0, count)
}

/**
 * Stories from the same section, most tags in common first and newest first among equals,
 * topped up with the section's newest stories. The first one is also the "Next story".
 */
export function relatedStories(all: ArticleSummary[], current: ArticleSummary, count = 3): ArticleSummary[] {
  const tags = new Set(current.tags.map((t) => t.slug))
  return all
    .filter((a) => a.section === current.section && a._id !== current._id)
    .map((article) => ({ article, shared: article.tags.filter((t) => tags.has(t.slug)).length }))
    .sort((a, b) => b.shared - a.shared)
    .slice(0, count)
    .map(({ article }) => article)
}
