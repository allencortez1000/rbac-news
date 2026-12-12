import { SECTIONS, type Section } from '@/lib/sections'
import type { ArticleSummary } from '@/lib/content/types'
import { selectToday, type TodayStrip } from './todayPicks'

export { selectTicker, selectToday, type TickerStories, type TodayStrip } from './todayPicks'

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
  /** The strip under the banner. */
  today: TodayStrip
  /** The story marked The Big Story, newest first; it leads its section's block. */
  bigStory: ArticleSummary | null
  sections: SectionStories[]
  documentaries: ArticleSummary[]
  /** The next stories not placed above, for the "Latest" list. */
  latest: ArticleSummary[]
}

/**
 * Which story goes where on the home page, from the newest-first summaries and their flags:
 * - The strip under the banner is "5 things today" (see selectToday).
 * - The Big Story is the newest story marked "featured"; it leads its section's block.
 * - Each other section block leads with its newest story not already in the strip, then lists
 *   the section's other stories in order: two under the lead, two as cards.
 * - The rail holds every story marked "documentary".
 */
export function selectHomeStories(articles: ArticleSummary[], now: Date): HomeStories | null {
  if (!articles.length) return null
  const bigStory = articles.find((a) => a.featured) ?? null
  const today = selectToday(articles, now, bigStory?._id ?? null)
  const inStrip = new Set(today.items.map((a) => a._id))
  const sections = SECTIONS.flatMap((section): SectionStories[] => {
    const stories = articles.filter((a) => a.section === section)
    const lead = (bigStory?.section === section ? bigStory : null) ?? stories.find((a) => !inStrip.has(a._id)) ?? stories[0]
    if (!lead) return []
    const rest = stories.filter((a) => a._id !== lead._id && !inStrip.has(a._id))
    return [{ section, lead, list: rest.slice(0, 2), grid: rest.slice(2, 4), total: stories.length }]
  })
  const placed = new Set([...inStrip, ...sections.flatMap((s) => [s.lead, ...s.list, ...s.grid].map((a) => a._id))])
  return {
    today,
    bigStory,
    sections,
    latest: articles.filter((a) => !placed.has(a._id)).slice(0, 5),
    documentaries: articles.filter((a) => a.documentary),
  }
}
