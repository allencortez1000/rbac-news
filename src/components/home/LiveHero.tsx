'use client'

import Image from 'next/image'
import { useEffect, useState } from 'react'
import { FacebookPlayer, useFacebookLive } from '@/components/live/FacebookLive'
import { useYouTubeLive } from '@/components/live/LiveStage'
import { YouTubeLivePlayer, useYouTubeSetLive } from '@/components/live/YouTubeSetLive'
import { useDockOpen } from '@/components/live/liveStore'
import { cx } from '@/lib/cx'
import type { SeasonalVideo } from '@/lib/content/types'
import { SeasonalPlayer } from './SeasonalPlayer'
import { useSeasonalNow } from './seasonalClock'
import { placeSeasonal, useHeardSeasonal, type SeasonalSpot } from './seasonalSpot'
import type { TickerStories } from './todayPicks'
import { Ticker } from './Ticker'

interface LiveHeroProps {
  channelId: string | null
  ticker: TickerStories | null
  /** The seasonal greeting video, while switched on in the admin and not over, as the server read it. */
  seasonal?: SeasonalVideo | null
  /** The server read a live the newsroom set in the admin. */
  liveSetByHand?: boolean
}

/**
 * The first screen of the home page, as on the official site: the "Uncovering truth. Delivering
 * stories." banner and the news ticker. When RBAC goes live, the stream takes the banner's place by
 * itself (muted), and the ticker moves under it: a broadcast on Facebook first, then a YouTube live
 * the newsroom set by hand in the admin, then one the channel check finds. Off air there is no
 * "Watch Live!": nothing on the page says live unless RBAC is (the head's review, R8).
 *
 * While the admin has a seasonal greeting on, it plays here in the banner's place when nothing is
 * live; while something is, it moves down to the Live band's slot (seasonalSpot.ts). It comes and
 * goes at its dates by the visitor's clock (seasonalClock.ts), and a page left open follows what the
 * admin does with it, as the band's checks of the site hear it.
 */
export function LiveHero({ channelId, ticker, seasonal = null, liveSetByHand = false }: LiveHeroProps) {
  // While the mini player is open the banner does not start a second player; it says the channel is live.
  const dockOpen = useDockOpen()
  // Facebook comes first: while RBAC is live there, YouTube is not checked.
  const facebook = useFacebookLive(dockOpen)
  const [setByHand, drop] = useYouTubeSetLive(dockOpen || Boolean(facebook))
  const youtube = facebook ? null : setByHand
  const { live, holder } = useYouTubeLive(channelId, dockOpen || Boolean(facebook) || Boolean(setByHand))
  const onAir = facebook ?? youtube ?? live
  // The live the server read counts until a player here has found one; from then on the players say,
  // so the greeting comes back up here when the live ends.
  const [found, setFound] = useState(false)
  if (onAir && !found) setFound(true)
  const busy = Boolean(onAir) || dockOpen || (liveSetByHand && !found)
  // The greeting as the server read it, then as the band's checks hear it; within its dates now.
  const heard = useHeardSeasonal()
  const current = useSeasonalNow(heard === undefined ? seasonal : heard)
  const spot: SeasonalSpot | null = current ? (busy ? 'band' : 'banner') : null
  useEffect(() => placeSeasonal(spot), [spot])
  useEffect(() => () => placeSeasonal(null), [])
  const greeting = spot === 'banner' ? current : null
  const greetingTitle = greeting?.title || 'A greeting from RBAC News'

  const tickerBar = ticker && ticker.items.length > 0 ? <Ticker ticker={ticker} /> : null
  return (
    <section aria-label={onAir ? `Live now: ${onAir.title}` : greeting ? greetingTitle : 'Watch RBAC News live'} className="bg-night" data-surface="night">
      <div className="bg-rbac-red pl-2 md:pl-2.5">
        {/* 16:9 up to a tablet, so the banner's words are not cut; the full screen's height from a laptop up. */}
        <div className="relative aspect-video w-full overflow-hidden bg-night lg:aspect-auto lg:h-[calc(100svh-var(--header-h))] lg:max-h-[900px] lg:min-h-[540px]">
          <div ref={holder} className={cx('absolute inset-0', !live && 'pointer-events-none opacity-0')} />
          {facebook && <FacebookPlayer key={facebook.href} href={facebook.href} title={facebook.title} />}
          {youtube && <YouTubeLivePlayer key={youtube.videoId} videoId={youtube.videoId} onGone={() => drop(youtube.videoId)} />}
          {greeting && <SeasonalPlayer key={greeting.url} video={greeting} />}
          {!onAir && !greeting && (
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
      {/* On a phone the banner is small: the ticker sits under it. So it does while a stream or the greeting plays, which it would cover. */}
      {tickerBar && <div className={cx('site-container py-4', !onAir && !greeting && 'md:hidden')}>{tickerBar}</div>}
    </section>
  )
}
