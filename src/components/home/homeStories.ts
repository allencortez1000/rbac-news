import { SECTIONS, type Section } from '@/lib/sections'
import type { ArticleSummary } from '@/lib/content/types'

export interface SectionStories {
  section: Section
  lead: ArticleSummary
  /** The two stories listed under the lead. */
  list: ArticleSummary[]
  /** The two cards beside the "All news" tile. */
  grid: ArticleSummary[]
  /** Every story in the section. */
  total: number
}

export interface HomeStories {
  bigStory: ArticleSummary
  /** The 02, 03 and 04 cells under the big story. */
  cells: ArticleSummary[]
  topFive: ArticleSummary[]
  sections: SectionStories[]
  documentaries: ArticleSummary[]
  /** The next stories not placed above, for the "Latest" list. */
  latest: ArticleSummary[]
}

/**
 * Which story goes where on the home page, from the newest-first summaries and their flags:
 * - The big story is the newest story marked "featured" (the Studio's "Eligible for The Big Story").
 * - The three cells under it are the newest of the others, whatever their flags.
 * - "5 things today" is the stories marked "top5", newest first.
 * - Each section block leads with its newest story that is not already in that top band, then
 *   lists the section's other stories in order: two under the lead, two as cards.
 * - The rail holds every story marked "documentary".
 */
export function selectHomeStories(articles: ArticleSummary[]): HomeStories | null {
  if (!articles.length) return null
  const bigStory = articles.find((a) => a.featured) ?? articles[0]
  const cells = articles.filter((a) => a._id !== bigStory._id).slice(0, 3)
  const topBand = new Set([bigStory, ...cells].map((a) => a._id))
  const sections = SECTIONS.flatMap((section): SectionStories[] => {
    const stories = articles.filter((a) => a.section === section)
    const lead = stories.find((a) => !topBand.has(a._id)) ?? stories[0]
    if (!lead) return []
    const rest = stories.filter((a) => a._id !== lead._id && !topBand.has(a._id))
    return [{ section, lead, list: rest.slice(0, 2), grid: rest.slice(2, 4), total: stories.length }]
  })
  const placed = new Set([...topBand, ...sections.flatMap((s) => [s.lead, ...s.list, ...s.grid].map((a) => a._id))])
  return {
    latest: articles.filter((a) => !placed.has(a._id)).slice(0, 5),
    bigStory,
    cells,
    topFive: articles.filter((a) => a.top5).slice(0, 5),
    sections,
    documentaries: articles.filter((a) => a.documentary),
  }
}
