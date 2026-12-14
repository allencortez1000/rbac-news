import type { Metadata } from 'next'
import { readLive, usingSupabase, videoMaxBytes } from '@/lib/admin/data'
import { requireAdmin } from '@/lib/admin/session'
import { SEASONAL_VIDEO_MAX_BYTES } from '@/lib/admin/uploads'
import { SeasonalForm } from './SeasonalForm'

export const metadata: Metadata = { title: 'Seasonal video' }

/** The seasonal greeting video (the head's review, R7), on a tab of its own instead of under Live. */
export default async function SeasonalPage() {
  await requireAdmin()
  const { seasonal } = await readLive()
  return (
    <div className="max-w-[760px]">
      <p className="kicker text-ink-soft">The home page’s Live slot</p>
      <h1 className="headline mt-1 text-[40px] leading-[1] md:text-[52px]">Seasonal video</h1>
      <p className="mt-4 text-[17px] leading-snug text-ink-soft">
        A greeting for the season, up to a minute and a half. While it is switched on, the home page’s Live slot plays it (without sound until the visitor turns it on)
        whenever nothing is live. A live always comes first, and the video never shows a LIVE badge.
      </p>
      <div className="mt-8">
        <SeasonalForm saved={seasonal} maxBytes={Math.min(videoMaxBytes(), SEASONAL_VIDEO_MAX_BYTES)} direct={usingSupabase()} />
      </div>
    </div>
  )
}
