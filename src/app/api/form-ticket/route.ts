import { json } from '@/lib/server/forms'
import { issueTicket } from '@/lib/server/formGuard'

export const dynamic = 'force-dynamic'

/** A ticket for the public forms (src/lib/server/formGuard.ts), asked for when a visitor starts on one. GET → { ticket }. */
export function GET() {
  return json({ ticket: issueTicket() })
}
