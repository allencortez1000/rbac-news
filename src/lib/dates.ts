import { currentTime } from './now'

export const TIME_ZONE = 'Asia/Manila'

const dateFormat = new Intl.DateTimeFormat('en-PH', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TIME_ZONE })
const longFormat = new Intl.DateTimeFormat('en-PH', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: TIME_ZONE,
  timeZoneName: 'short',
})
const timeFormat = new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: TIME_ZONE })

/** "just now", "42 min ago", "3 hrs ago", then the date: "Dec 6, 2026". */
export function relativeTime(iso: string, now: Date = currentTime()): string {
  const then = new Date(iso).getTime()
  const minutes = Math.floor(Math.max(0, now.getTime() - then) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`
  return dateFormat.format(new Date(iso))
}

/** "Dec 6, 2026" */
export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso))
}

/** "Monday, December 7, 2026 at 1:47 PM PST" style, used in title attributes. */
export function formatLongDate(iso: string): string {
  return longFormat.format(new Date(iso))
}

/** "1:47 PM" in Manila time. */
export function formatTime(iso: string): string {
  return timeFormat.format(new Date(iso))
}

const dayFormat = new Intl.DateTimeFormat('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: TIME_ZONE })
/** The Manila date of an instant (UTC+8 all year), "2026-12-12". */
const manilaDay = (time: number) => new Date(time + 8 * 3_600_000).toISOString().slice(0, 10)

/**
 * When a scheduled story goes out, in Manila time: "Today, 3:00 PM", "Tomorrow, 9:00 AM",
 * "Mon, Dec 14, 3:00 PM"; in a sentence, "today, 3:00 PM".
 */
export function formatWhen(iso: string, now: Date = currentTime(), inSentence = false): string {
  const day = manilaDay(Date.parse(iso))
  const today = now.getTime()
  const name =
    day === manilaDay(today)
      ? 'Today'
      : day === manilaDay(today + 86_400_000)
        ? 'Tomorrow'
        : day === manilaDay(today - 86_400_000)
          ? 'Yesterday'
          : dayFormat.format(new Date(iso))
  return `${inSentence && !name.includes(' ') ? name.toLowerCase() : name}, ${formatTime(iso)}`
}

/** "13:00" (24-hour, as stored in schedules) to "1:00 PM". */
export function formatClock(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number)
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/**
 * "Dec 26, 11:59 PM" in Manila time, with the year when it is not this one ("Jan 6, 2027, 12:00 AM").
 * Written out by hand, not with Intl, so a page and the browser that takes it over always agree.
 */
export function formatManilaMoment(iso: string, now: Date = currentTime()): string {
  const local = new Date(Date.parse(iso) + 8 * 3_600_000).toISOString()
  const year = local.slice(0, 4)
  const thisYear = new Date(now.getTime() + 8 * 3_600_000).toISOString().slice(0, 4)
  return `${MONTHS[Number(local.slice(5, 7)) - 1]} ${Number(local.slice(8, 10))}${year === thisYear ? '' : `, ${year}`}, ${formatClock(local.slice(11, 16))}`
}

/** Seconds to "m:ss". */
export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

/** "4 min read", never less than one minute. */
export function readTimeLabel(minutes: number): string {
  return `${Math.max(1, Math.round(minutes))} min read`
}

const fullDateFormat = new Intl.DateTimeFormat('en-PH', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TIME_ZONE })
const dateTimeFormat = new Intl.DateTimeFormat('en-PH', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: TIME_ZONE,
  timeZoneName: 'short',
})

/** "September 1, 2026" */
export function formatFullDate(iso: string): string {
  return fullDateFormat.format(new Date(iso))
}

/** "December 7, 2026 at 1:47 PM GMT+8": the date, the time and the time zone, for an article's dateline. */
export function formatDateTime(iso: string): string {
  return dateTimeFormat.format(new Date(iso))
}
