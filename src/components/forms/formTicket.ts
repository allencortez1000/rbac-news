'use client'

/**
 * The ticket the public forms send with what they send (src/lib/server/formGuard.ts). Asked for
 * once a visitor starts on a form (its first focus), not with every page, and kept for the visit;
 * a sending made sooner than the server allows waits the rest of the time, so a person never sees
 * the "one moment" answer.
 */
const MIN_AGE_MS = 2_000
const KEEP_MS = 12 * 3_600_000

let held: { ticket: string; at: number } | null = null
let asking: Promise<void> | null = null

/** Starts asking for a ticket, if none is held: on a form's first focus. */
export function prepareFormTicket() {
  if ((held && Date.now() - held.at < KEEP_MS) || asking) return
  asking = fetch('/api/form-ticket', { cache: 'no-store' })
    .then((response): Promise<{ ticket?: string }> | { ticket?: string } => (response.ok ? response.json() : {}))
    .then(({ ticket }) => {
      if (ticket) held = { ticket, at: Date.now() }
    })
    .catch(() => undefined)
    .finally(() => {
      asking = null
    })
}

/** The ticket to send, once it is old enough; empty when none could be had (the server then says to reload). */
export async function formTicket(): Promise<string> {
  prepareFormTicket()
  if (asking) await asking
  if (!held) return ''
  const wait = held.at + MIN_AGE_MS + 200 - Date.now()
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
  return held.ticket
}
