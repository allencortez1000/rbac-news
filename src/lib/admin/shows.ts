/**
 * The show form of the admin (the head's review, R9): a show as form values, and form values back
 * into a show. Its name, host or hosts, description, picture and times on air are edited; its past
 * episodes and web address stay as they are.
 *
 * No import from this project, so the tests can load this file as it is (tests/admin.test.mjs).
 */
import type { AuthorSummary, DayKey, ScheduleSlot } from '../content/types'
import type { AdminProgram, StoredProgram } from './store'

/** The days of the week, Monday first (as DAY_KEYS in ../sections). */
export const WEEK: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
const DAY_NAMES: Record<DayKey, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' }

/** One line of the form's times on air: the days it is on, and when it starts and ends ("HH:MM", Manila time). */
export interface AiringRow {
  days: DayKey[]
  start: string
  end: string
}

export interface ShowFormValues {
  /** Null for a new show. */
  id: string | null
  title: string
  host: string
  description: string
  rows: AiringRow[]
  /** The picture's address, or null for none yet. */
  picture: string | null
  /** Empty when the picture is described as the form does by itself (see autoAlt). */
  pictureAlt: string
  featured: boolean
}

export interface ShowFormError {
  error: string
  /** The form field the error is about, to focus it. */
  field?: string
}

/** The picture a show without one shows. */
export const PLACEHOLDER_COVER = '/media/on-air.jpg'

/** The picture's description when none is written: "Hangout Session with DJ Babes on RBAC News". */
export function autoAlt(title: string, host: string | null | undefined): string {
  return `${title}${host ? ` with ${host}` : ''} on RBAC News`
}

/** "9:00 AM" (as formatClock in ../dates). */
function clock(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number)
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
}

const byWeek = (a: ScheduleSlot, b: ScheduleSlot) => WEEK.indexOf(a.day) - WEEK.indexOf(b.day) || a.start.localeCompare(b.start)

/** A schedule as the form's lines: the days that share a start and an end go on one line, in the order of the week. */
export function airingRows(schedule: ScheduleSlot[]): AiringRow[] {
  const rows = new Map<string, AiringRow>()
  for (const slot of [...schedule].sort(byWeek)) {
    const key = `${slot.start}-${slot.end}`
    const row = rows.get(key) ?? { days: [], start: slot.start, end: slot.end }
    if (!row.days.includes(slot.day)) row.days.push(slot.day)
    rows.set(key, row)
  }
  return [...rows.values()]
}

/** A show as the form shows it; `featured` is the slug of the show the home page features now. */
export function showFormValues(entry: AdminProgram | null, featured: string | null): ShowFormValues {
  if (!entry) return { id: null, title: '', host: '', description: '', rows: [], picture: null, pictureAlt: '', featured: false }
  const p = entry.program
  const placeholder = p.coverArt.url === PLACEHOLDER_COVER
  return {
    id: p._id,
    title: p.title,
    host: p.host?.name ?? '',
    description: p.description,
    rows: airingRows(p.schedule),
    picture: placeholder ? null : p.coverArt.url,
    pictureAlt: placeholder || p.coverArt.alt === autoAlt(p.title, p.host?.name) ? '' : p.coverArt.alt,
    featured: featured === p.slug,
  }
}

/** A host who has no author profile, shown by name: "Junard Acapulco & Sir Manny" → "JA" (as namedHost in ../supabase/rows). */
function namedHost(name: string): AuthorSummary {
  const initials = name
    .split(/\s+/)
    .filter((w) => /^[A-Z]/.test(w))
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
  return { name, slug: '', role: 'Host', avatar: null, initials }
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

interface ParseContext {
  /** The show being changed, or null for a new one. */
  existing: AdminProgram | null
  /** Every show, to keep web addresses unique and times on air apart. */
  programs: AdminProgram[]
  username: string
  /** The address of a picture uploaded with the form, if any. */
  uploadedPicture: string | null
  /** A web address from a name: "Hangout Session" → "hangout-session". */
  slugify: (text: string) => string
  /** The id a new show gets. */
  newId: string
  now: Date
}

/**
 * The show the form describes, or why it cannot be saved. The form sends `rows` (how many lines
 * of times on air it has) and, for each line n, `day-n` (once for each day ticked), `start-n` and
 * `end-n`. Two shows are never on air at the same time: a time already taken is refused, with the
 * show that has it.
 */
export function showFromForm(form: FormData, context: ParseContext): StoredProgram | ShowFormError {
  const { existing, programs, username, uploadedPicture, slugify, newId, now } = context
  const text = (name: string) => String(form.get(name) ?? '').trim()
  const title = text('title').replace(/\s+/g, ' ')
  if (!title) return { error: 'Write the show’s name.', field: 'title' }
  if (title.length > 80) return { error: 'The name is longer than 80 characters: make it shorter.', field: 'title' }
  const hostName = text('host').replace(/\s+/g, ' ')
  if (hostName.length > 120) return { error: 'The host’s name is longer than 120 characters: make it shorter.', field: 'host' }
  const description = text('description')
  if (description.length > 2000) return { error: 'The description is longer than 2,000 characters: make it shorter.', field: 'description' }

  // The times on air.
  const schedule: ScheduleSlot[] = []
  const rows = Math.min(Number(text('rows')) || 0, 50)
  for (let n = 0; n < rows; n++) {
    const days = WEEK.filter((day) => form.getAll(`day-${n}`).includes(day))
    const start = text(`start-${n}`)
    const end = text(`end-${n}`)
    if (!days.length && !start && !end) continue
    const line = rows > 1 ? ` (line ${n + 1})` : ''
    if (!days.length) return { error: `Tick the days this time is on air${line}.`, field: `day-${n}-mon` }
    if (!start) return { error: `Give the time the show starts${line}.`, field: `start-${n}` }
    if (!end) return { error: `Give the time the show ends${line}.`, field: `end-${n}` }
    if (!TIME.test(start)) return { error: `The start is not a time${line}: write it as 9:00 AM.`, field: `start-${n}` }
    if (!TIME.test(end)) return { error: `The end is not a time${line}: write it as 10:00 AM.`, field: `end-${n}` }
    if (end <= start)
      return { error: `The show must end after it starts, on the same day${line}. One that runs to midnight ends at 11:59 PM.`, field: `end-${n}` }
    for (const day of days) {
      const clash = schedule.find((s) => s.day === day && s.start < end && start < s.end)
      if (clash) return { error: `Two of its times overlap on ${DAY_NAMES[day]}: ${clock(clash.start)}–${clock(clash.end)} and ${clock(start)}–${clock(end)}.`, field: `start-${n}` }
      const other = programs.find((p) => p.program._id !== existing?.program._id && p.program.schedule.some((s) => s.day === day && s.start < end && start < s.end))
      if (other) {
        const taken = other.program.schedule.find((s) => s.day === day && s.start < end && start < s.end)!
        return {
          error: `“${other.program.title}” is on air on ${DAY_NAMES[day]} from ${clock(taken.start)} to ${clock(taken.end)}. Change or remove its time first, or choose another time.`,
          field: `start-${n}`,
        }
      }
      schedule.push({ day, start, end })
    }
  }
  schedule.sort(byWeek)

  // The host: the author's profile it had while the name is the same, otherwise the name as written.
  const host = !hostName ? null : existing?.program.host?.name === hostName ? existing.program.host : namedHost(hostName)

  // The web address: kept for a show that has one, so links to it keep working.
  let slug = existing?.program.slug
  if (!slug) {
    const base = slugify(title) || 'show'
    const taken = new Set(programs.map((p) => p.program.slug))
    slug = base
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`
  }

  const previous = existing?.program.coverArt
  const url = uploadedPicture ?? (previous?.url || PLACEHOLDER_COVER)
  const alt = text('pictureAlt') || autoAlt(title, host?.name)
  return {
    _id: existing?.program._id ?? newId,
    slug,
    title,
    host,
    coverArt: { ...(uploadedPicture ? {} : previous), url, alt, crop: uploadedPicture ? '16:9' : (previous?.crop ?? '16:9') },
    description,
    schedule,
    streamUrl: existing?.program.streamUrl ?? '',
    savedAt: now.toISOString(),
    savedBy: username,
  }
}
