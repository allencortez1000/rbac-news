import { DAY_KEYS, type DayKey } from './sections'
import { TIME_ZONE } from './dates'

export interface Slot {
  day: DayKey
  start: string
  end: string
}

const manilaParts = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const WEEKDAY: Record<string, DayKey> = { Mon: 'mon', Tue: 'tue', Wed: 'wed', Thu: 'thu', Fri: 'fri', Sat: 'sat', Sun: 'sun' }

/** Day of the week and "HH:MM" in Manila for a moment in time. */
export function manilaClock(date: Date): { day: DayKey; time: string; ymd: string } {
  const parts = Object.fromEntries(manilaParts.formatToParts(date).map((p) => [p.type, p.value]))
  return { day: WEEKDAY[parts.weekday], time: `${parts.hour}:${parts.minute}`, ymd: `${parts.year}-${parts.month}-${parts.day}` }
}

/** The ISO instant of a Manila wall-clock time, `daysAhead` days after `date`'s Manila date. */
export function manilaInstant(date: Date, daysAhead: number, hhmm: string): string {
  const { ymd } = manilaClock(date)
  const base = new Date(`${ymd}T${hhmm}:00+08:00`)
  return new Date(base.getTime() + daysAhead * 86400000).toISOString()
}

export function isOnAir(slot: Slot, date: Date): boolean {
  const { day, time } = manilaClock(date)
  return slot.day === day && slot.start <= time && time < slot.end
}

/** The slot playing now and the next slot to start, searching up to a week ahead. */
export function findSlots<T extends { schedule: Slot[] }>(
  programs: T[],
  date: Date,
): { onAir: { program: T; slot: Slot } | null; next: { program: T; slot: Slot; startsAt: string } | null } {
  const { day, time } = manilaClock(date)
  let onAir: { program: T; slot: Slot } | null = null
  for (const program of programs) {
    const slot = program.schedule.find((s) => s.day === day && s.start <= time && time < s.end)
    if (slot) {
      onAir = { program, slot }
      break
    }
  }
  const today = DAY_KEYS.indexOf(day)
  for (let ahead = 0; ahead < 8; ahead++) {
    const key = DAY_KEYS[(today + ahead) % 7]
    const candidates = programs
      .flatMap((program) => program.schedule.filter((s) => s.day === key).map((slot) => ({ program, slot })))
      .filter(({ slot }) => ahead > 0 || slot.start > time)
      .sort((a, b) => a.slot.start.localeCompare(b.slot.start))
    if (candidates.length) {
      const first = candidates[0]
      return { onAir, next: { ...first, startsAt: manilaInstant(date, ahead, first.slot.start) } }
    }
  }
  return { onAir, next: null }
}

/** A show and its next time on air by its own schedule; no time for a show that is not on the weekly schedule. */
export function nextAiring<T extends { schedule: Slot[] }>(program: T, date: Date): { program: T; slot: Slot | null; startsAt: string | null } {
  return findSlots([program], date).next ?? { program, slot: null, startsAt: null }
}
