import type { Metadata } from 'next'
import { requireAdmin } from '@/lib/admin/session'
import { readLive, usingSupabase, videoMaxBytes } from '@/lib/admin/data'
import { SEASONAL_VIDEO_MAX_BYTES } from '@/lib/admin/uploads'
import { getLiveStatus } from '@/lib/content'
import { noticeClass } from '../../ui'
import { LiveForm } from './LiveForm'
import { SeasonalForm } from './SeasonalForm'

export const metadata: Metadata = { title: 'Live' }

export default async function LivePage() {
  await requireAdmin()
  const store = await readLive()
  const { youtubeChannelId } = await getLiveStatus()
  const setting = process.env.RBAC_FACEBOOK_LIVE_URL?.trim()
  const pageToken = Boolean(process.env.RBAC_FACEBOOK_PAGE_TOKEN?.trim())
  const bothSet = Boolean((store.live?.facebookUrl || setting) && store.youtube?.url)
  return (
    <div className="max-w-[760px]">
      <p className="kicker text-ink-soft">Facebook and YouTube</p>
      <h1 className="headline mt-1 text-[40px] leading-[1] md:text-[52px]">Live</h1>
      <p className="mt-4 text-[17px] leading-snug text-ink-soft">
        While RBAC News is live, paste the broadcast’s address here: the home banner, the Live page and the small player on every page show it. When the broadcast
        ends, press “End the live”. Facebook comes first: while a Facebook live is on, it is shown instead of YouTube.
      </p>

      <div className="mt-6 space-y-3">
        {bothSet && <p className={noticeClass}>A Facebook live and a YouTube live are both set: the site shows the Facebook one. End it to show YouTube.</p>}
        {setting && (
          <p className={noticeClass}>
            The site’s own setting RBAC_FACEBOOK_LIVE_URL names a broadcast ({setting}), and it comes before the Facebook address saved here. Empty it in the site’s
            settings (.env.local, or Netlify) for this page to decide.
          </p>
        )}
      </div>

      <div className="mt-8 space-y-8">
        <section className="space-y-3">
          {pageToken && (
            <p className={noticeClass}>
              The site also finds a Facebook live by itself (RBAC_FACEBOOK_PAGE_TOKEN is set): an address saved here is only needed when that does not work.
            </p>
          )}
          <LiveForm platform="facebook" url={store.live?.facebookUrl ?? ''} title={store.live?.facebookTitle ?? ''} />
        </section>
        <section className="space-y-3">
          {youtubeChannelId && (
            <p className="text-[15px] leading-snug text-ink-soft">
              The site already finds a public live on the RBAC News YouTube channel by itself. An address here is for the other cases: an unlisted stream, a stream on
              another channel, or to put it on the site at once.
            </p>
          )}
          <LiveForm platform="youtube" url={store.youtube?.url ?? ''} title={store.youtube?.title ?? ''} />
        </section>
        <section>
          <SeasonalForm saved={store.seasonal} maxBytes={Math.min(videoMaxBytes(), SEASONAL_VIDEO_MAX_BYTES)} direct={usingSupabase()} />
        </section>
      </div>
    </div>
  )
}
