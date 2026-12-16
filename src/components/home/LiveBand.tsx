'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ProgramPlay } from '@/components/shows/ProgramPlay'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { trackEvent } from '@/lib/analytics'
import { formatClock } from '@/lib/dates'
import { LIVE_STATUS_SECONDS } from '@/lib/live-status'
import { currentTime } from '@/lib/now'
import { DAY_LABELS } from '@/lib/sections'
import type { LiveStatus, OnAirSlot, ProgramSummary, ScheduleSlot } from '@/lib/content/types'
import { Illustration } from '@/components/ui/Illustration'
import { useYouTubeLive } from '@/components/live/LiveStage'
import { cx } from '@/lib/cx'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { SeasonalPlayer } from './SeasonalPlayer'
import { useSeasonalNow } from './seasonalClock'
import { hearSeasonal, useSeasonalSpot } from './seasonalSpot'

/** The show in the Up next card: the next on the schedule, or the one the admin features (with its next time on air, if it has one). */
export interface UpNext {
  program: ProgramSummary
  slot: ScheduleSlot | null
  /** ISO instant its next time on air starts. */
  startsAt: string | null
}

interface LiveBandProps {
  live: LiveStatus
  onAir: OnAirSlot | null
  next: UpNext | null
  /** `next` is the show the admin features (the head's review, R9), not the next on the schedule. */
  featured?: boolean
  /** Still of the stream; without one the panel shows the broadcast drawing. */
  thumbnail?: string | null
  /** The company's own line, shown when nothing is streaming. */
  text: string
  /** Watch the YouTube channel and play the stream here when it is live. Off where the page already does (the home banner). */
  watchYouTube?: boolean
  /** Where past broadcasts are, for "Watch replays" while nothing is live. Default: the YouTube channel. */
  replays?: { url: string; platform: 'facebook' | 'youtube' } | null
  /** Refresh the live state from /api/live-status every 30 seconds (LIVE_STATUS_SECONDS), while the page is in view. */
  poll?: boolean
}

/** "1h 05m" until the next show, or "4:09" in its last hour; empty until mounted. */
function useCountdown(startsAt: string | null | undefined): string {
  const [text, setText] = useState('')
  useEffect(() => {
    if (!startsAt) return
    const tick = () => {
      const ms = new Date(startsAt).getTime() - currentTime().getTime()
      if (ms <= 0) return setText('starting now')
      const hours = Math.floor(ms / 3600000)
      const minutes = Math.floor((ms % 3600000) / 60000)
      const seconds = Math.floor((ms % 60000) / 1000)
      setText(hours > 0 ? `${hours}h ${String(minutes).padStart(2, '0')}m` : `${minutes}:${String(seconds).padStart(2, '0')}`)
    }
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [startsAt])
  return text
}

const PLATFORM = { facebook: 'Facebook', youtube: 'YouTube' } as const

/**
 * The home page's night band. Left, the live slot: while RBAC is live, the seasonal greeting video
 * when the admin has one on (R7, no badge; the live then plays in the banner above, which has the
 * greeting the rest of the time), or else the way to the stream (with the LIVE badge); while nothing
 * is live, "Watch replays", with no badge. Right, the programme on the schedule now, or the show the
 * admin features, or the next on the schedule. Only the live status (set in the admin, polled every
 * 30 seconds) turns on a live mark here, never the schedule (the head's review, R8).
 */
export function LiveBand({ live: initialLive, onAir, next, featured = false, thumbnail, text, watchYouTube = true, replays, poll = true }: LiveBandProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const [live, setLive] = useState(initialLive)
  const countdown = useCountdown(next?.startsAt)
  // Watch the YouTube channel; the stream takes the picture's place while it is live.
  const { live: detected, holder } = useYouTubeLive(initialLive.youtubeChannelId || null, !watchYouTube)

  useEffect(() => {
    if (!poll) return
    const id = window.setInterval(async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const res = await fetch('/api/live-status', { cache: 'no-store' })
        if (res.ok) {
          const status = (await res.json()) as Partial<LiveStatus>
          setLive((current) => ({ ...current, ...status }))
          // The banner follows the greeting by these checks too (seasonalSpot.ts).
          if (status.seasonal !== undefined) hearSeasonal(status.seasonal)
        }
      } catch {
        // Offline or a failed poll: keep showing the last known state.
      }
    }, LIVE_STATUS_SECONDS * 1000)
    return () => {
      window.clearInterval(id)
      hearSeasonal(undefined)
    }
  }, [poll])

  const program = onAir?.program ?? next?.program ?? null
  const slot = onAir?.slot ?? next?.slot ?? null
  const liveNow = live.isLive || Boolean(detected)
  const livePlatform = live.platform ?? 'youtube'
  // The programme's slot is now and RBAC is live: then, and only then, it is on air.
  const onAirLive = Boolean(onAir) && liveNow
  const replay = replays ?? { url: live.youtubeUrl, platform: 'youtube' as const }
  // The greeting plays here while RBAC is live, the banner then showing the live; the rest of the time
  // the banner plays it. Until the banner has said where (and on a page without it), the live the server read decides.
  const placed = useSeasonalSpot()
  // Within its dates by the visitor's clock (seasonalClock.ts).
  const seasonalNow = useSeasonalNow(live.seasonal ?? null)
  const seasonal = (placed ?? (liveNow ? 'band' : 'banner')) === 'band' ? seasonalNow : null
  const seasonalTitle = seasonal?.title || 'A greeting from RBAC News'
  const slotPicture = thumbnail ? (
    <Image src={thumbnail} alt="" fill sizes="(min-width: 1280px) 800px, 100vw" className="object-cover opacity-80" />
  ) : (
    <Illustration name="broadcast" size={140} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
  )
  const playMark = (
    <span className="absolute bottom-0 right-0 grid h-14 w-14 place-items-center bg-rbac-red text-white transition-colors duration-300 group-hover:bg-rbac-red-deep">
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="translate-x-0.5">
        <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
      </svg>
    </span>
  )

  return (
    <section ref={sectionRef} aria-labelledby="live-band-title" className="bg-night py-14 text-white md:py-20" data-surface="night">
      <div className="site-container">
        <SectionHeader
          id="live-band-title"
          title={liveNow ? 'On air now' : 'Live & on air'}
          label="RBAC Live"
          tone="dark"
          intro={text}
        />
      </div>
      <div className="mt-10 grid grid-cols-1 border-y border-night-rule md:mt-12 lg:grid-cols-12">
        <div className="lg:col-span-7 lg:border-r lg:border-night-rule">
          <div className="group p-5 md:p-6">
            {/* A YouTube live the channel check finds plays right here, muted (where the band watches the channel). */}
            <div className="media-zoom relative aspect-video overflow-hidden bg-night-raised">
              <div ref={holder} className={cx('absolute inset-0', !detected && 'pointer-events-none opacity-0')} />
              {detected ? (
                <span className="chip pointer-events-none absolute left-3 top-3">
                  <span className="live-dot" aria-hidden="true" />
                  Live now
                </span>
              ) : seasonal ? (
                <SeasonalPlayer video={seasonal} />
              ) : liveNow ? (
                <Link href="/live" className="absolute inset-0 block" onClick={() => trackEvent('outbound_live', { state: 'live' })} aria-label={`Watch RBAC News live on ${PLATFORM[livePlatform]}`}>
                  {slotPicture}
                  <span className="chip absolute left-3 top-3">
                    <span className="live-dot" aria-hidden="true" />
                    Live now on {PLATFORM[livePlatform]}
                  </span>
                  {playMark}
                </Link>
              ) : (
                <a href={replay.url} target="_blank" rel="noopener noreferrer" className="absolute inset-0 block" onClick={() => trackEvent('outbound_replays', { platform: replay.platform })} aria-label={`Watch replays on ${PLATFORM[replay.platform]} (opens in a new tab)`}>
                  {slotPicture}
                  <span className="absolute left-0 top-0 flex items-center gap-2 bg-night px-3 py-2">
                    <span className="kicker text-night-soft">Replays on {PLATFORM[replay.platform]}</span>
                  </span>
                  {playMark}
                </a>
              )}
            </div>
            <p className="headline mt-6 text-[30px] leading-[1.02] md:text-[40px]">
              {seasonal && !detected ? (
                seasonalTitle
              ) : detected || liveNow ? (
                <Link href="/live" className="underline-draw">
                  {detected ? detected.title : live.title || 'RBAC News Live'}
                </Link>
              ) : (
                <a href={replay.url} target="_blank" rel="noopener noreferrer" className="underline-draw">
                  Watch replays
                </a>
              )}
            </p>
            <p className="mt-2 max-w-xl text-[16px] leading-snug text-night-soft">
              {detected
                ? 'Live now from RBAC News. The stream starts muted: use the player’s volume control to hear it.'
                : seasonal
                  ? 'A message from all of us at RBAC News, while we are live.'
                  : liveNow
                    ? `RBAC News is live on ${PLATFORM[livePlatform]} now. Watch it on the Live page.`
                    : `Nothing is live right now. Our past broadcasts are on ${PLATFORM[replay.platform]}.`}
            </p>
          </div>
        </div>
        <div className="flex flex-col justify-between border-t border-night-rule p-5 md:p-6 lg:col-span-5 lg:border-t-0">
          <div>
            <p className="kicker flex items-center gap-2.5 text-night-soft">
              {!program ? (
                <span className="marker">RBAC News</span>
              ) : onAirLive ? (
                <>
                  <span className="live-dot" style={{ width: 8, height: 8 }} aria-hidden="true" />
                  {' On air now on RBAC News'}
                </>
              ) : onAir ? (
                <span className="marker">Scheduled now on RBAC News</span>
              ) : featured ? (
                <span className="marker">Featured on RBAC News</span>
              ) : (
                <span className="marker">Up next on RBAC News</span>
              )}
            </p>
            {program ? (
              <div className="mt-6">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-night-raised">
                  {program.coverArt?.url && <Image src={program.coverArt.url} alt="" fill sizes="(min-width: 1024px) 520px, 100vw" className="object-cover" />}
                </div>
                <h3 className="headline mt-6 text-[34px] leading-[0.98] md:text-[48px]">
                  <Link href={`/shows/${program.slug}`} className="underline-draw">
                    {program.title}
                  </Link>
                </h3>
                {program.host && <p className="mt-2 text-[16px] text-night-soft">with {program.host.name}</p>}
                {slot && (
                  <p className="meta mt-2 text-night-soft">
                    {DAY_LABELS[slot.day]} / {formatClock(slot.start)}–{formatClock(slot.end)}
                  </p>
                )}
                {!onAir && countdown && (
                  <p className="mono mt-4 text-[26px] text-white" aria-live="off">
                    <span className="kicker mr-3 text-night-soft">Starts in</span>
                    {countdown}
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-6">
                <p className="headline text-[34px] leading-[0.98] md:text-[48px]">Uncovering truth. Delivering stories.</p>
                <p className="mt-4 max-w-md text-[16px] leading-snug text-night-soft">{text}</p>
                <div className="mt-8">
                  <ArrowButton href={replay.url} variant="light" external>
                    {`Open our ${PLATFORM[replay.platform]} page`}
                  </ArrowButton>
                </div>
              </div>
            )}
          </div>
          {program && (
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <ProgramPlay size="lg" tone="dark" program={program} onAir={onAirLive} label={onAirLive ? `${program.title} live` : program.title} />
              <p className="text-[16px] font-medium">{onAirLive ? 'Watch live' : 'Watch the latest episodes'}</p>
              <ArrowButton href="/shows" variant="light" className="ml-auto">
                Full schedule
              </ArrowButton>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
