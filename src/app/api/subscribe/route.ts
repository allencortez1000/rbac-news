import { getSiteSettings } from '@/lib/content'
import { currentTime } from '@/lib/now'
import { EMAIL_PATTERN, field, json, readBody, storeSubscriber } from '@/lib/server/forms'
import { SIGN_UPS_PER_HOUR, clientAddress, sentInTheLastHour, ticketProblem, tooOften } from '@/lib/server/formGuard'

export const dynamic = 'force-dynamic'

/**
 * Newsletter sign-up. POST { email, source, website } → { ok, error? }.
 * "website" is a hidden field people never see: anything in it means a bot filled the form,
 * which gets a success answer and is not stored. Scripts are kept out by a ticket and by limits
 * (src/lib/server/formGuard.ts).
 */
export async function POST(request: Request) {
  const body = await readBody(request)
  if (!body) return json({ ok: false, error: 'Invalid request.' }, 400)
  if (field(body, 'website', 200)) return json({ ok: true })

  const email = field(body, 'email', 254).toLowerCase()
  if (!EMAIL_PATTERN.test(email)) return json({ ok: false, error: 'Enter a valid email address.' }, 400)
  const late = ticketProblem(field(body, 'ticket', 200))
  if (late) return json({ ok: false, error: late }, 400)
  const busy = 'Many people are signing up just now. Please try again in a while.'
  if (tooOften('subscribe', clientAddress(request))) return json({ ok: false, error: busy }, 429)
  if (((await sentInTheLastHour('subscribers', currentTime())) ?? 0) >= SIGN_UPS_PER_HOUR) return json({ ok: false, error: busy }, 429)

  try {
    const stored = await storeSubscriber(email, field(body, 'source', 60) || 'site', currentTime().toISOString())
    if (!stored) {
      const { email: contact } = await getSiteSettings()
      return json({ ok: false, error: `Sign-ups are not set up on this site yet. Please email ${contact}.` }, 503)
    }
    return json({ ok: true })
  } catch (error) {
    console.error('[subscribe] could not store the sign-up', error)
    return json({ ok: false, error: 'Could not subscribe. Please try again in a moment.' }, 502)
  }
}
