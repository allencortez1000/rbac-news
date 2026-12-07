'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { PlayButton } from '@/components/player/PlayButton'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { trackEvent } from '@/lib/analytics'
import { formatClock } from '@/lib/dates'
import { currentTime } from '@/lib/now'
import { DAY_LABELS } from '@/lib/sections'
import type { LiveStatus, NextSlot, OnAirSlot } from '@/lib/content/types'
import { Illustration } from '@/components/ui/Illustration'
import { SectionHeader } from '@/components/ui/SectionHeader'

interface LiveBandProps {
  live: LiveStatus
  onAir: OnAirSlot | null
  next: NextSlot | null
  /** Still of the stream; without one the panel shows the broadcast drawing. */
  thumbnail?: string | null
  /** Refresh the live state from /api/live-status every 10 seconds. */
  poll?: boolean
}

/** "1h 05m" until the next show, or "4:09" in its last hour; empty until mounted. */
function useCountdown(startsAt: string | undefined): string {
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

/** The home page's night band: the YouTube stream on the left, the radio program on air (or next) on the right. */
export function LiveBand({ live: initialLive, onAir, next, thumbnail, poll = true }: LiveBandProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const [live, setLive] = useState(initialLive)
  const countdown = useCountdown(next?.startsAt)

  useEffect(() => {
    if (!poll) return
    const id = window.setInterval(async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const res = await fetch('/api/live-status', { cache: 'no-store' })
        if (res.ok) {
          const status = (await res.json()) as Partial<LiveStatus>
          setLive((current) => ({ ...current, ...status }))
        }
      } catch {
        // Offline or a failed poll: keep showing the last known state.
      }
    }, 10000)
    return () => window.clearInterval(id)
  }, [poll])

  const program = onAir?.program ?? next?.program ?? null
  const slot = onAir?.slot ?? next?.slot ?? null

  return (
    <section ref={sectionRef} aria-labelledby="live-band-title" className="bg-night py-20 text-white md:py-32" data-surface="night">
      <div className="site-container">
        <SectionHeader
          id="live-band-title"
          title={live.isLive ? 'On air now.' : 'Live & on air.'}
          label="RBAC Live"
          tone="dark"
          intro="Breaking coverage and game nights stream on YouTube. RBAC Radio is on air Monday to Saturday, 6 AM to 10 PM."
        />
      </div>
      <div className="mt-12 grid grid-cols-1 border-y border-night-rule md:mt-16 lg:grid-cols-12">
        <div className="lg:col-span-7 lg:border-r lg:border-night-rule">
          <Link href="/live" className="group block p-5 md:p-6" onClick={() => trackEvent('outbound_live', { state: live.isLive ? 'live' : 'offline' })}>
            <div className="media-zoom relative aspect-video overflow-hidden bg-night-raised">
              {thumbnail ? (
                <Image src={thumbnail} alt="" fill sizes="(min-width: 1280px) 800px, 100vw" className="object-cover opacity-80" />
              ) : (
                <Illustration name="broadcast" size={140} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
              )}
              <div className="absolute left-0 top-0 flex items-center gap-2 bg-night px-3 py-2">
                {live.isLive ? (
                  <>
                    <span className="live-dot" aria-hidden="true" />
                    <span className="kicker text-white">Live</span>
                  </>
                ) : (
                  <span className="kicker text-night-soft">Offline: next stream on the schedule</span>
                )}
              </div>
              <span className="absolute bottom-0 right-0 grid h-14 w-14 place-items-center bg-rbac-red text-white transition-colors duration-300 group-hover:bg-rbac-red-deep">
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="translate-x-0.5">
                  <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
                </svg>
              </span>
            </div>
            <p className="headline mt-6 text-[30px] leading-[1.02] md:text-[40px]">
              <span className="underline-draw">{live.isLive ? (live.title ?? 'RBAC News Live') : 'Watch live on YouTube'}</span>
            </p>
            <p className="mt-2 max-w-xl text-[16px] leading-snug text-night-soft">
              {live.isLive ? 'Streaming now. Join the chat on YouTube.' : 'The stream opens for breaking news, game nights and special coverage. Replays stay on our channel.'}
            </p>
          </Link>
        </div>
        <div className="flex flex-col justify-between border-t border-night-rule p-5 md:p-6 lg:col-span-5 lg:border-t-0">
          <div>
            <p className="kicker flex items-center gap-2.5 text-night-soft">
              {onAir ? (
                <>
                  <span className="live-dot" style={{ width: 8, height: 8 }} aria-hidden="true" />
                  {' On air now: RBAC Radio'}
                </>
              ) : (
                <span className="marker">Up next: RBAC Radio</span>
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
                <p className="mt-2 text-[16px] text-night-soft">with {program.host?.name}</p>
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
              <p className="mt-5 text-night-soft">No programs scheduled.</p>
            )}
          </div>
          {program && (
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <PlayButton
                size="lg"
                tone="dark"
                track={{
                  id: `live:${program.slug}`,
                  title: program.title,
                  subtitle: onAir ? 'Live on RBAC Radio' : 'Latest from RBAC Radio',
                  art: program.coverArt,
                  src: program.streamUrl,
                  kind: 'live',
                  href: `/shows/${program.slug}`,
                }}
                label={onAir ? `${program.title} live` : program.title}
              />
              <p className="text-[16px] font-medium">{onAir ? 'Listen live' : 'Listen to the latest'}</p>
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
