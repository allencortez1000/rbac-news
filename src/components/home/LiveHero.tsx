'use client'

import Image from 'next/image'
import { FacebookPlayer, useFacebookLive } from '@/components/live/FacebookLive'
import { useYouTubeLive } from '@/components/live/LiveStage'
import { YouTubeLivePlayer, useYouTubeSetLive } from '@/components/live/YouTubeSetLive'
import { useDockOpen } from '@/components/live/liveStore'
import { cx } from '@/lib/cx'
import type { TickerStories } from './todayPicks'
import { Ticker } from './Ticker'

interface LiveHeroProps {
  channelId: string | null
  ticker: TickerStories | null
}

/**
 * The first screen of the home page, as on the official site: the "Uncovering truth. Delivering
 * stories." banner and the news ticker. When RBAC goes live, the stream takes the banner's place by
 * itself (muted), and the ticker moves under it: a broadcast on Facebook first, then a YouTube live
 * the newsroom set by hand in the admin, then one the channel check finds. Off air there is no
 * "Watch Live!": nothing on the page says live unless RBAC is (the head's review, R8).
 */
export function LiveHero({ channelId, ticker }: LiveHeroProps) {
  // While the mini player is open the banner does not start a second player; it says the channel is live.
  const dockOpen = useDockOpen()
  // Facebook comes first: while RBAC is live there, YouTube is not checked.
  const facebook = useFacebookLive(dockOpen)
  const [setByHand, drop] = useYouTubeSetLive(dockOpen || Boolean(facebook))
  const youtube = facebook ? null : setByHand
  const { live, holder } = useYouTubeLive(channelId, dockOpen || Boolean(facebook) || Boolean(setByHand))
  const onAir = facebook ?? youtube ?? live
  const tickerBar = ticker && ticker.items.length > 0 ? <Ticker ticker={ticker} /> : null
  return (
    <section aria-label={onAir ? `Live now: ${onAir.title}` : 'Watch RBAC News live'} className="bg-night" data-surface="night">
      <div className="bg-rbac-red pl-2 md:pl-2.5">
        {/* 16:9 up to a tablet, so the banner's words are not cut; the full screen's height from a laptop up. */}
        <div className="relative aspect-video w-full overflow-hidden bg-night lg:aspect-auto lg:h-[calc(100svh-var(--header-h))] lg:max-h-[900px] lg:min-h-[540px]">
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
      {/* On a phone the banner is small: the ticker sits under it. So it does while the stream plays. */}
      {tickerBar && <div className={cx('site-container py-4', !onAir && 'md:hidden')}>{tickerBar}</div>}
    </section>
  )
}
