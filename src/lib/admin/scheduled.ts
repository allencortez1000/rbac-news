/**
 * Scheduled stories (the head's review, R4): a story set to go out by itself at its date and time.
 * Every minute while one is due, Supabase's cron asks the site to put it out
 * (supabase/migrations/20261212160000_scheduled_stories.sql, src/app/api/scheduled/route.ts).
 *
 * An hourly filler is a scheduled story made to fill an hour without live news: it stays out when
 * another story (not a filler) went out in the hour before its time.
 *
 * No imports, so the tests can load this file as it is (tests/admin.test.mjs).
 */

/** Where a story stands in the schedule: waiting for its time, or an hourly filler that stayed out. */
export type Schedule = 'scheduled' | 'skipped'

export const isSchedule = (value: unknown): value is Schedule => value === 'scheduled' || value === 'skipped'

/** How long before its time another story keeps an hourly filler out. */
export const FILLER_WINDOW_MS = 60 * 60_000

export interface ScheduleEntry {
  id: string
  /** Its date and time; for a scheduled story, when it goes out. */
  publishedAt: string
  /** On the site. */
  published: boolean
  schedule: Schedule | null
  filler: boolean
}

/** True for a story waiting to go out at its time. */
export const isScheduled = (story: Pick<ScheduleEntry, 'published' | 'schedule'>) => !story.published && story.schedule === 'scheduled'

/** True for a scheduled story whose time has come. */
export const isDue = (story: Pick<ScheduleEntry, 'published' | 'schedule' | 'publishedAt'>, now: Date) =>
  isScheduled(story) && Date.parse(story.publishedAt) <= now.getTime()

/**
 * What the schedule does now: every scheduled story whose time has come goes out, the earliest
 * first, except an hourly filler when another story that is not a filler went out in the hour
 * before its time, or at that very time (a story that goes out here counts for the fillers after it).
 */
export function dueNow(stories: readonly ScheduleEntry[], now: Date): { publish: string[]; skip: string[] } {
  // The earliest first; at the same time, stories before fillers, which they may keep out.
  const due = stories
    .filter((s) => isDue(s, now))
    .sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt) || Number(a.filler) - Number(b.filler) || a.id.localeCompare(b.id))
  const wentOut = stories.filter((s) => s.published && !s.filler).map((s) => Date.parse(s.publishedAt))
  const publish: string[] = []
  const skip: string[] = []
  for (const story of due) {
    const time = Date.parse(story.publishedAt)
    if (story.filler && wentOut.some((t) => t > time - FILLER_WINDOW_MS && t <= time)) {
      skip.push(story.id)
      continue
    }
    publish.push(story.id)
    if (!story.filler) wentOut.push(time)
  }
  return { publish, skip }
}
