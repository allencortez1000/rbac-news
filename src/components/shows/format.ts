import type { Track } from '@/components/player/PlayerProvider'
import type { ProgramSummary, ScheduleSlot } from '@/lib/content/types'
import { formatClock } from '@/lib/dates'
import { DAY_KEYS, DAY_LABELS, type DayKey } from '@/lib/sections'

/** "Mon" */
export function dayShort(day: DayKey): string {
  return DAY_LABELS[day].slice(0, 3)
}

const dayIndex = (day: DayKey) => DAY_KEYS.indexOf(day)

/**
 * The days a run of slots covers: "Mon–Sat" (or "Monday to Saturday" with `long`), a single day,
 * or a list when the days are not consecutive.
 */
export function dayRange(days: DayKey[], long = false): string {
  const sorted = [...new Set(days)].sort((a, b) => dayIndex(a) - dayIndex(b))
  const label = (day: DayKey) => (long ? DAY_LABELS[day] : dayShort(day))
  if (sorted.length === 0) return ''
  if (sorted.length === 1) return label(sorted[0])
  const consecutive = sorted.every((day, i) => i === 0 || dayIndex(day) === dayIndex(sorted[i - 1]) + 1)
  if (consecutive) return long ? `${label(sorted[0])} to ${label(sorted[sorted.length - 1])}` : `${label(sorted[0])}–${label(sorted[sorted.length - 1])}`
  return long ? joinList(sorted.map(label)) : sorted.map(label).join(', ')
}

/** "A, B and C" */
export function joinList(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

/** The time a program usually airs, and on which days: the start and end shared by most of its slots. */
export function mainSlot(schedule: ScheduleSlot[]): { days: DayKey[]; start: string; end: string } | null {
  const groups = new Map<string, { days: DayKey[]; start: string; end: string }>()
  for (const slot of schedule) {
    const key = `${slot.start}-${slot.end}`
    const group = groups.get(key) ?? { days: [], start: slot.start, end: slot.end }
    group.days.push(slot.day)
    groups.set(key, group)
  }
  let best: { days: DayKey[]; start: string; end: string } | null = null
  for (const group of groups.values()) {
    if (!best || group.days.length > best.days.length || (group.days.length === best.days.length && group.start < best.start)) best = group
  }
  return best
}

/** "Mon–Sat · 6:00 AM–9:00 AM" */
export function scheduleLabel(schedule: ScheduleSlot[]): string {
  const slot = mainSlot(schedule)
  return slot ? `${dayRange(slot.days)} · ${formatClock(slot.start)}–${formatClock(slot.end)}` : ''
}

const firstStart = (program: ProgramSummary) => program.schedule.reduce<string | null>((min, s) => (min === null || s.start < min ? s.start : min), null)

/** Programs in the order they air through the day; unscheduled ones last. */
export function byAiringOrder<T extends ProgramSummary>(programs: T[]): T[] {
  return [...programs].sort((a, b) => {
    const x = firstStart(a)
    const y = firstStart(b)
    if (x === y) return 0
    if (x === null) return 1
    if (y === null) return -1
    return x.localeCompare(y)
  })
}

/** The program's stream as a player track. */
export function liveTrack(program: ProgramSummary, onAir: boolean): Track {
  return {
    id: `live:${program.slug}`,
    title: program.title,
    subtitle: onAir ? 'Live on RBAC Radio' : 'RBAC Radio',
    art: program.coverArt,
    src: program.streamUrl,
    kind: 'live',
    href: `/shows/${program.slug}`,
  }
}
