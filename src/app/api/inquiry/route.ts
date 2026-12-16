import { getSiteSettings } from '@/lib/content'
import { currentTime } from '@/lib/now'
import { EMAIL_PATTERN, PHONE_PATTERN, canEmail, canStore, emailInquiry, field, json, readBody, storeInquiry, type Inquiry } from '@/lib/server/forms'
import {
  INQUIRIES_PER_EMAIL_PER_HOUR,
  INQUIRIES_PER_HOUR,
  MOST_LINKS,
  clientAddress,
  linkCount,
  sentInTheLastHour,
  ticketProblem,
  tooOften,
} from '@/lib/server/formGuard'

export const dynamic = 'force-dynamic'

/**
 * Advertising and contact inquiries.
 * POST { kind, name, company, email, phone, budget, message, website } → { ok, emailed?, error? }.
 *
 * The inquiry is stored in Sanity (when a write token is set) or in the Supabase project, and
 * emailed to the newsroom through Resend (when an API key is set). The form tells the sender it
 * is "saved in our system" when it was not emailed, so with neither in place the answer is an
 * error that points to the newsroom's address rather than a thank-you for a message nobody will
 * receive. Scripts are kept out by a ticket and by limits (src/lib/server/formGuard.ts).
 */
export async function POST(request: Request) {
  const body = await readBody(request)
  if (!body) return json({ ok: false, error: 'Invalid request.' }, 400)
  // The hidden "website" field: only bots fill it in.
  if (field(body, 'website', 200)) return json({ ok: true, emailed: false })

  const inquiry: Inquiry = {
    kind: field(body, 'kind', 20) === 'advertise' ? 'advertise' : 'contact',
    name: field(body, 'name', 120),
    company: field(body, 'company', 160),
    email: field(body, 'email', 254),
    phone: field(body, 'phone', 20),
    budget: field(body, 'budget', 80),
    message: field(body, 'message', 5000),
    createdAt: currentTime().toISOString(),
  }
  if (inquiry.name.length < 2) return json({ ok: false, error: 'Please enter your name.' }, 400)
  if (!EMAIL_PATTERN.test(inquiry.email)) return json({ ok: false, error: 'Enter a valid email address.' }, 400)
  if (inquiry.phone && !PHONE_PATTERN.test(inquiry.phone)) return json({ ok: false, error: 'Enter a valid phone number.' }, 400)
  if (inquiry.message.length < 10) return json({ ok: false, error: 'Tell us a little more (at least 10 characters).' }, 400)
  if (linkCount(`${inquiry.name} ${inquiry.company} ${inquiry.message}`) > MOST_LINKS) {
    return json({ ok: false, error: `Please send at most ${MOST_LINKS} links.` }, 400)
  }
  const late = ticketProblem(field(body, 'ticket', 200))
  if (late) return json({ ok: false, error: late }, 400)

  const site = await getSiteSettings()
  if (!canStore() && !canEmail()) {
    return json({ ok: false, error: `Inquiries are not set up on this site yet. Please email ${site.email}.` }, 503)
  }
  const busy = `We have had many messages just now. Please try again later, or email ${site.email}.`
  if (tooOften('inquiry', clientAddress(request))) return json({ ok: false, error: busy }, 429)
  const now = currentTime()
  const [fromThem, fromAll] = await Promise.all([sentInTheLastHour('inquiries', now, inquiry.email), sentInTheLastHour('inquiries', now)])
  if ((fromThem ?? 0) >= INQUIRIES_PER_EMAIL_PER_HOUR || (fromAll ?? 0) >= INQUIRIES_PER_HOUR) return json({ ok: false, error: busy }, 429)

  const [stored, emailed] = await Promise.all([
    storeInquiry(inquiry).catch((error) => {
      console.error('[inquiry] could not store the inquiry', error)
      return false
    }),
    emailInquiry(inquiry, site.email).catch((error) => {
      console.error('[inquiry] could not email the inquiry', error)
      return false
    }),
  ])
  if (!stored && !emailed) {
    return json({ ok: false, error: `Something went wrong. Please try again or email ${site.email}.` }, 502)
  }
  return json({ ok: true, emailed })
}
