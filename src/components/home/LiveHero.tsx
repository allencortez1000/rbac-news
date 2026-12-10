'use client'

import Image from 'next/image'
import { FacebookPlayer, useFacebookLive } from '@/components/live/FacebookLive'
import { useYouTubeLive } from '@/components/live/LiveStage'
import { YouTubeLivePlayer, useYouTubeSetLive } from '@/components/live/YouTubeSetLive'
import { useDockOpen } from '@/components/live/liveStore'
import { trackEvent } from '@/lib/analytics'
import { cx } from '@/lib/cx'
import { Ticker } from './Ticker'

interface LiveHeroProps {
  channelId: string | null
  youtubeUrl: string
  ticker?: { labels: string[]; items: string[] }
}

/**
 * The first screen of the home page, as on the official site: the "Uncovering truth. Delivering
 * stories." banner, the "Watch Live!" button and the breaking-news ticker. When the YouTube channel
 * goes live, the stream takes the banner's place by itself (muted), and the ticker moves under it.
 * A broadcast on Facebook does the same, and comes first when both are live; then a YouTube live
 * the newsroom set by hand in the admin, then one the channel check finds.
 */
export function LiveHero({ channelId, youtubeUrl, ticker }: LiveHeroProps) {
  // While the mini player is open the banner does not start a second player; it says the channel is live.
  const dockOpen = useDockOpen()
  // Facebook comes first: while RBAC is live there, YouTube is not checked.
  const facebook = useFacebookLive(dockOpen)
  const [setByHand, drop] = useYouTubeSetLive(dockOpen || Boolean(facebook))
  const youtube = facebook ? null : setByHand
  const { live, holder } = useYouTubeLive(channelId, dockOpen || Boolean(facebook) || Boolean(setByHand))
  const onAir = facebook ?? youtube ?? live
  const tickerBar = ticker && ticker.items.length > 0 ? <Ticker labels={ticker.labels} items={ticker.items} /> : null
  return (
    <section aria-label={onAir ? `Live now: ${onAir.title}` : 'Watch RBAC News live'} className="bg-night" data-surface="night">
      <div className="bg-rbac-red pl-2 md:pl-2.5">
        <div className="relative aspect-video w-full overflow-hidden bg-night md:aspect-auto md:h-[calc(100svh-var(--header-h))] md:max-h-[900px] md:min-h-[540px]">
          <div ref={holder} className={cx('absolute inset-0', !live && 'pointer-events-none opacity-0')} />
          {facebook && <FacebookPlayer key={facebook.href} href={facebook.href} title={facebook.title} />}
          {youtube && <YouTubeLivePlayer key={youtube.videoId} videoId={youtube.videoId} onGone={() => drop(youtube.videoId)} />}
          {!onAir && (
            <>
              <Image
                src="/media/on-air.jpg"
                alt="RBAC News Online: Uncovering truth. Delivering stories. The RBAC News studio microphone."
                fill
                priority
                fetchPriority="high"
                sizes="100vw"
                className="object-cover object-[30%_50%]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" aria-hidden="true" />
              <a
                href={youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-live-button
                onClick={() => trackEvent('outbound_live', { state: 'offline' })}
                className="btn-watch absolute left-[48%] top-[62%] hidden -translate-x-1/2 -translate-y-1/2 md:inline-flex"
              >
                Watch Live!
              </a>
              {tickerBar && <div className="site-container absolute inset-x-0 bottom-8 hidden md:block">{tickerBar}</div>}
              {dockOpen && (
                <span className="chip pointer-events-none absolute left-4 top-4 md:left-6 md:top-6">
                  <span className="live-dot" aria-hidden="true" />
                  Live now · playing in the mini player
                </span>
              )}
            </>
          )}
          {/* Facebook's player has its own header and LIVE badge in that corner. */}
          {(live || youtube) && (
            <span className="chip pointer-events-none absolute left-4 top-4 md:left-6 md:top-6">
              <span className="live-dot" aria-hidden="true" />
              Live now
            </span>
          )}
        </div>
      </div>
      {/* On a phone the banner is small: the button and the ticker sit under it. So does the ticker while the stream plays. */}
      <div className={cx('site-container space-y-4 py-4', !onAir && 'md:hidden')}>
        {!onAir && (
          <a href={youtubeUrl} target="_blank" rel="noopener noreferrer" data-live-button className="btn-watch w-full md:hidden" onClick={() => trackEvent('outbound_live', { state: 'offline' })}>
            Watch Live!
          </a>
        )}
        {tickerBar}
      </div>
    </section>
  )
}
