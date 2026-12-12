// The home page's strip under the banner ("5 things today") and the banner's ticker: which stories
// they show. No imports at run time: the tests load this file as it is (tests/home.test.mjs).
import type { ArticleSummary } from '../../lib/content/types'

export interface TodayStrip {
  /** Up to five stories, numbered 01 to 05. */
  items: ArticleSummary[]
  /** Every one is from today (Manila): the strip is "5 things today"; otherwise it is the fallback, "Top stories". */
  allToday: boolean
}

const manilaDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' })

/** The Manila date of an instant, "2026-12-12". */
const manilaDay = (date: Date) => manilaDate.format(date)

/**
 * Her picks in the order she set (1 first); those without a place after them, as they come
 * (newest first). The admin's order panel shows them in this same order.
 */
export function inPickOrder<T extends { top5Rank?: number | null }>(picks: T[]): T[] {
  const place = (a: T) => a.top5Rank ?? Number.POSITIVE_INFINITY
  return [...picks].sort((a, b) => place(a) - place(b))
}

/**
 * "5 things today", the strip under the banner (the head's review, R5): only stories published
 * today (Asia/Manila), those she picked ("5 things today" ticked) first, in the order she set
 * (see inPickOrder), then today's newest, five
 * in all. At midnight yesterday's stories drop out by themselves. When today has fewer than five,
 * the newest earlier stories fill the strip, and it is then called "Top stories", so it never
 * says "today" over yesterday's news. The Big Story leads its own section, so the strip leaves it
 * out unless she picked it, or today has no fifth story without it.
 */
export function selectToday(articles: ArticleSummary[], now: Date, bigStoryId: string | null = null): TodayStrip {
  const today = manilaDay(now)
  const ofToday = articles.filter((a) => manilaDay(new Date(a.publishedAt)) === today)
  const picks = inPickOrder(ofToday.filter((a) => a.top5))
  const newest = ofToday.filter((a) => !a.top5)
  const withoutBig = [...picks, ...newest.filter((a) => a._id !== bigStoryId)]
  const todays = withoutBig.length >= 5 ? withoutBig : [...picks, ...newest]
  if (todays.length >= 5) return { items: todays.slice(0, 5), allToday: true }
  const shown = new Set(ofToday.map((a) => a._id))
  const earlier = articles.filter((a) => !shown.has(a._id) && a._id !== bigStoryId)
  return { items: [...withoutBig, ...earlier].slice(0, 5), allToday: false }
}

export interface TickerStories {
  /** Breaking: stories marked Breaking. Latest: none is, so the newest headlines. */
  kind: 'breaking' | 'latest'
  labels: string[]
  items: { title: string; href: string }[]
}

/**
 * The banner's ticker lists real stories, each a link: those marked Breaking, newest first, under
 * the labels set for it (BREAKING, BREAKING NEWS, ALERT). With none marked, the five newest
 * headlines under a calm LATEST label, so the ticker never cries "breaking" over nothing.
 */
export function selectTicker(articles: ArticleSummary[], breakingLabels: string[] = []): TickerStories | null {
  const link = (a: ArticleSummary) => ({ title: a.title, href: `/${a.section}/${a.slug}` })
  const breaking = articles.filter((a) => a.breaking)
  if (breaking.length) return { kind: 'breaking', labels: breakingLabels.length ? breakingLabels : ['BREAKING'], items: breaking.slice(0, 8).map(link) }
  if (!articles.length) return null
  return { kind: 'latest', labels: ['LATEST'], items: articles.slice(0, 5).map(link) }
}
