/**
 * What keeps scripts from flooding the public forms (/api/inquiry, /api/subscribe), beside their
 * hidden "website" field, which a script that posts to the address directly just leaves empty:
 *
 * - a ticket: the form asks /api/form-ticket for one when a visitor starts on it (signed, with the
 *   time), and a sending without a good one, or sooner than two seconds after it, is refused;
 * - a limit per address (IP) in each copy of the server: five sendings in ten minutes;
 * - limits read from the database, which hold across all copies: an email address may send three
 *   inquiries an hour, the site takes thirty inquiries and sixty new sign-ups an hour in all (so the
 *   email quota cannot be used up), and an inquiry may carry five links at most.
 *
 * Server only. The limits say so in words a person can act on, with the newsroom's address.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { supabase, usingSupabase } from '@/lib/supabase/server'

const MIN_AGE_MS = 2_000
const MAX_AGE_MS = 24 * 3_600_000

declare global {
  var rbacFormSecret: string | undefined
}

/** The ticket's key: one of the server's own secrets, or else one made when the server starts. */
function key(): string {
  const set = process.env.ADMIN_SESSION_SECRET?.trim() || process.env.SUPABASE_SECRET_KEY?.trim()
  if (set) return `form ticket:${set}`
  globalThis.rbacFormSecret ??= randomBytes(32).toString('base64url')
  return globalThis.rbacFormSecret
}

const sign = (time: string) => createHmac('sha256', key()).update(time).digest('base64url')

/** A new ticket: the time it was given, signed. */
export function issueTicket(now = Date.now()): string {
  const time = String(now)
  return `${time}.${sign(time)}`
}

/** What is wrong with a sending's ticket, in words for the sender; null when it is good. */
export function ticketProblem(ticket: string, now = Date.now()): string | null {
  const [time, mac] = ticket.split('.')
  const expected = time && /^\d{10,16}$/.test(time) ? sign(time) : ''
  if (!mac || !expected || mac.length !== expected.length || !timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) {
    return 'Please reload the page and send it again.'
  }
  const age = now - Number(time)
  if (age < MIN_AGE_MS) return 'One moment, then send it again.'
  if (age > MAX_AGE_MS) return 'This page has been open a long time: reload it and send it again.'
  return null
}

/** The sender's address, as Netlify (or another proxy) passes it on. */
export function clientAddress(request: Request): string {
  const forwarded = request.headers.get('x-nf-client-connection-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0] ?? request.headers.get('x-real-ip')
  return forwarded?.trim() || 'unknown'
}

const recent = new Map<string, number[]>()

/** True once `address` has sent `max` times within `windowMs` to this copy of the server (counting this one). */
export function tooOften(form: string, address: string, now = Date.now(), max = 5, windowMs = 10 * 60_000): boolean {
  const id = `${form} ${address}`
  const times = (recent.get(id) ?? []).filter((time) => now - time < windowMs)
  times.push(now)
  recent.set(id, times)
  // Kept small: addresses not seen for a while are dropped.
  if (recent.size > 5_000) for (const [other, list] of recent) if (now - list[list.length - 1] > windowMs) recent.delete(other)
  return times.length > max
}

/** How many rows `table` has had in the last hour (for one email address, if given); null without the database. */
export async function sentInTheLastHour(table: 'inquiries' | 'subscribers', now: Date, email?: string): Promise<number | null> {
  if (!usingSupabase()) return null
  let query = supabase('fresh')
    .from(table)
    .select('created_at', { count: 'exact', head: true })
    .gte('created_at', new Date(now.getTime() - 3_600_000).toISOString())
  // Any case of the same address (% and _ are taken as they are).
  if (email) query = query.ilike('email', email.replace(/[%_\\]/g, '\\$&'))
  const { count, error } = await query
  // A count that cannot be read does not stop a person: the other checks still stand.
  if (error) {
    console.error(`[forms] could not count the ${table} of the last hour: ${error.message}`)
    return null
  }
  return count ?? 0
}

export const INQUIRIES_PER_EMAIL_PER_HOUR = 3
export const INQUIRIES_PER_HOUR = 30
export const SIGN_UPS_PER_HOUR = 60
export const MOST_LINKS = 5

/** The links in a text (http://, https:// or www.). */
export const linkCount = (text: string) => text.match(/https?:\/\/|www\./gi)?.length ?? 0
