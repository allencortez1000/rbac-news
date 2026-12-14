import type { Metadata } from 'next'
import { readLive, usingSupabase, videoMaxBytes } from '@/lib/admin/data'
import { requireAdmin } from '@/lib/admin/session'
import { SEASONAL_VIDEO_MAX_BYTES } from '@/lib/admin/uploads'
import { currentTime } from '@/lib/now'
import { SeasonalForm } from './SeasonalForm'

export const metadata: Metadata = { title: 'Seasonal video' }

/** The seasonal greeting video (the head's review, R7), on a tab of its own instead of under Live. */
export default async function SeasonalPage() {
  await requireAdmin()
  const { seasonal } = await readLive()
  return (
    <div className="max-w-[760px]">
      <p className="kicker text-ink-soft">The top of the home page</p>
      <h1 className="headline mt-1 text-[40px] leading-[1] md:text-[52px]">Seasonal video</h1>
      <p className="mt-4 text-[17px] leading-snug text-ink-soft">
        A greeting for the season, up to a minute and a half. While it is switched on, the home page plays it in its banner, at the top, in place of the picture,
        like an ad: without sound and without the player&rsquo;s buttons, over and over. While RBAC is live, the live takes the banner and the greeting moves
        down to the Live slot. Give it dates to show it only for the season. It never shows a LIVE badge.
      </p>
      <div className="mt-8">
        <SeasonalForm
          saved={seasonal}
          maxBytes={Math.min(videoMaxBytes(), SEASONAL_VIDEO_MAX_BYTES)}
          direct={usingSupabase()}
          renderedAt={currentTime().toISOString()}
        />
      </div>
    </div>
  )
}
