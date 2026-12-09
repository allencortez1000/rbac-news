'use client'

import Image from 'next/image'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { LiteYouTube } from '@/components/article/LiteYouTube'
import { ArrowIcon } from '@/components/ui/ArrowButton'
import { trackEvent } from '@/lib/analytics'
import { cx } from '@/lib/cx'

/** The little of YouTube's IFrame Player API this component uses. */
interface YouTubeVideoData {
  video_id?: string
  title?: string
  isPlayable?: boolean
  isLive?: boolean
}
interface YouTubePlayer {
  getVideoData(): YouTubeVideoData | undefined
  pauseVideo(): void
  destroy(): void
}
interface YouTubeApi {
  Player: new (
    element: HTMLIFrameElement,
    options: { events: { onReady?: () => void; onError?: () => void; onStateChange?: (event: { data: number }) => void } },
  ) => YouTubePlayer
}
declare global {
  interface Window {
    YT?: YouTubeApi
    onYouTubeIframeAPIReady?: () => void
  }
}

let apiLoading: Promise<void> | null = null

/** Loads YouTube's player API once, the first time a page needs it. */
function loadYouTubeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve()
  if (!apiLoading) {
    apiLoading = new Promise((resolve) => {
      const previous = window.onYouTubeIframeAPIReady
      window.onYouTubeIframeAPIReady = () => {
        previous?.()
        resolve()
      }
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      script.async = true
      document.head.appendChild(script)
    })
  }
  return apiLoading
}

/** How often to ask again while the channel is off air and the page is open and visible. */
const RECHECK_MS = 120_000
/** How long to wait for the player to say that what it loaded is a live broadcast. */
const CONFIRM_MS = 8_000
const POSTER = '/media/on-air.jpg'
const POSTER_ALT = 'The RBAC News studio microphone under the words “Uncovering truth. Delivering stories.”'

interface LiveStageProps {
  /** The YouTube channel id ("UC…"). Without one the page cannot tell whether the channel is live. */
  channelId: string | null
  /** The channel's address, for the poster and the button. */
  youtubeUrl: string
  /** The line under the player. */
  text: string
  /** Set when the newsroom has switched "live" on by hand in the CMS: the player shows at once. */
  forced?: { videoId: string | null; title: string } | null
  /** Shown under the player, beside the text: the programme on air, live updates. */
  aside?: ReactNode
}

/**
 * The top of the Live page. Off air, it is the station's picture with a link to YouTube. The
 * moment the channel goes live on YouTube, the stream appears here by itself, muted and at
 * theatre size: it fills the band, as large as the window can show whole. When the broadcast
 * ends, the picture comes back.
 *
 * It finds out by asking YouTube's own player: an invisible embed of the channel's live stream
 * either reports a broadcast that is playing live, or an error when the channel is off air. It
 * asks on arrival and then every two minutes while the page is open and visible. Visitors who
 * have asked their browser to save data are not checked and keep the picture.
 */
/**
 * Watches a YouTube channel and reports when it is live. Put `holder` on an element with a size:
 * the player is built inside it, unseen until it reports a live broadcast, and then it is the
 * stream itself (muted). Off air it is removed again and the check repeats every two minutes.
 * `paused` turns the check off (for example when the CMS already says the channel is live).
 */
export function useYouTubeLive(channelId: string | null, paused = false) {
  const forced = paused
  const [live, setLive] = useState<{ title: string } | null>(null)
  const holder = useRef<HTMLDivElement>(null)
  const player = useRef<YouTubePlayer | null>(null)
  const timers = useRef<number[]>([])
  const isLive = useRef(false)

  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id))
    timers.current = []
  }
  const later = (run: () => void, ms: number) => timers.current.push(window.setTimeout(run, ms))

  const removePlayer = useCallback(() => {
    try {
      player.current?.destroy()
    } catch {
      // The player was already gone.
    }
    player.current = null
    holder.current?.replaceChildren()
  }, [])

  const probe = useCallback(() => {
    const box = holder.current
    if (!box || !channelId || isLive.current) return
    clearTimers()
    removePlayer()

    const offAir = (again = RECHECK_MS) => {
      clearTimers()
      removePlayer()
      if (isLive.current) {
        isLive.current = false
        setLive(null)
        window.dispatchEvent(new CustomEvent('rbac:live', { detail: false }))
      }
      later(() => {
        if (document.visibilityState === 'visible') probe()
      }, again)
    }

    const frame = document.createElement('iframe')
    frame.src = `https://www.youtube-nocookie.com/embed/live_stream?channel=${encodeURIComponent(channelId)}&enablejsapi=1&autoplay=1&mute=1&rel=0&playsinline=1&origin=${encodeURIComponent(window.location.origin)}`
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
    frame.allowFullscreen = true
    frame.title = 'RBAC News live stream'
    frame.tabIndex = -1
    frame.setAttribute('aria-hidden', 'true')
    frame.className = 'absolute inset-0 h-full w-full'
    box.appendChild(frame)

    loadYouTubeApi().then(() => {
      if (!frame.isConnected || !window.YT) return
      const current = new window.YT.Player(frame, {
        events: {
          onReady: () => {
            const loaded = current.getVideoData()
            // Off air, the embed has no broadcast to load and reports an unplayable placeholder.
            if (!loaded?.isPlayable || !loaded.video_id || loaded.video_id === 'live_stream') return offAir()
            // Something loaded. Wait for the player to say it is live now, not a stream scheduled for later.
            const started = Date.now()
            const confirm = () => {
              const data = current.getVideoData()
              if (data?.isLive) {
                clearTimers()
                isLive.current = true
                frame.tabIndex = 0
                frame.removeAttribute('aria-hidden')
                if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) current.pauseVideo()
                setLive({ title: data.title?.trim() || 'RBAC News Live' })
                window.dispatchEvent(new CustomEvent('rbac:live', { detail: true }))
                trackEvent('live_detected', {})
              } else if (Date.now() - started > CONFIRM_MS) {
                offAir()
              } else {
                later(confirm, 300)
              }
            }
            confirm()
          },
          onError: () => offAir(),
          // 0: the broadcast has ended.
          onStateChange: (event) => {
            if (event.data === 0 && isLive.current) offAir(30_000)
          },
        },
      })
      player.current = current
    })
    // No answer at all (blocked, offline): keep the picture and try again later.
    later(() => {
      if (!isLive.current) offAir()
    }, 15_000)
  }, [channelId, removePlayer])

  useEffect(() => {
    if (!channelId || forced) return
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return
    probe()
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !isLive.current && !player.current) probe()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      clearTimers()
      removePlayer()
      isLive.current = false
    }
  }, [channelId, forced, probe, removePlayer])
  return { live, holder }
}

export function LiveStage({ channelId, youtubeUrl, text, forced, aside }: LiveStageProps) {
  const { live, holder } = useYouTubeLive(channelId, Boolean(forced))

  const onAir = Boolean(live || forced)
  const title = live?.title ?? forced?.title ?? 'RBAC News Live'
  const outbound = () => trackEvent('outbound_live', { state: onAir ? 'live' : 'offline' })

  // One tree for both states, so the player is never rebuilt when the page switches: only the
  // classes change. Off air the picture sits in a centred column. On air the stream takes the
  // whole band: as wide as the window allows while its full height still fits on the screen.
  return (
    <div className={onAir ? 'py-4 lg:py-5' : 'py-8 lg:py-12'}>
      <div className="site-container">
        <div className={cx('flex items-center gap-x-4 gap-y-2 border-t-[3px] border-white', onAir ? 'pt-3' : 'flex-wrap justify-between pt-4')}>
          {onAir && (
            <span className="chip shrink-0" data-tone="dark">
              <span className="live-dot" aria-hidden="true" />
              Live now
            </span>
          )}
          <h1 className={cx('headline min-w-0', onAir ? 'truncate text-[19px] leading-tight md:text-[24px]' : 'text-[32px] leading-[1.08] md:text-[44px]')}>
            {onAir ? title : 'Watch RBAC News live'}
          </h1>
          {!onAir && <p className="kicker text-night-soft">RBAC News on YouTube</p>}
        </div>
        <p className="sr-only" aria-live="polite">
          {live ? 'RBAC News is live now. The stream has started muted.' : ''}
        </p>
      </div>

      <div className={onAir ? 'mt-3 lg:mt-4' : 'site-container mt-6'}>
        <div
          data-live-stage={onAir ? 'on-air' : 'off-air'}
          className={onAir ? 'mx-auto w-full' : 'mx-auto w-full lg:w-2/3'}
          style={onAir ? { maxWidth: 'max(22rem, calc((100svh - 12rem) * 16 / 9))' } : undefined}
        >
          {forced ? (
            <LiteYouTube videoId={forced.videoId} channelId={channelId} title={forced.title} autoplay poster={forced.videoId ? undefined : POSTER} />
          ) : (
            <div className="relative aspect-video overflow-hidden bg-night-raised">
              {/* The player lives here. Until it reports a live broadcast it stays under the picture, unseen. */}
              <div ref={holder} className={cx('absolute inset-0', !live && 'pointer-events-none opacity-0')} />
              {!live && (
                <a href={youtubeUrl} target="_blank" rel="noopener noreferrer" aria-label="Watch RBAC News live on YouTube" onClick={outbound} className="group absolute inset-0 block">
                  <span className="media-zoom absolute inset-0 block">
                    <Image src={POSTER} alt={POSTER_ALT} fill priority sizes="(min-width: 1024px) 860px, 100vw" className="object-cover" />
                  </span>
                  <span className="absolute bottom-0 left-0 flex items-center gap-3 bg-rbac-red py-2.5 pl-3 pr-4 text-white transition-colors group-hover:bg-rbac-red-deep">
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
                    </svg>
                    <span className="kicker">Opens YouTube</span>
                  </span>
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="site-container">
        <div className={cx('mt-5 grid grid-cols-1 gap-x-8 gap-y-8 lg:grid-cols-12', !onAir && !aside && 'mx-auto lg:w-2/3 lg:!grid-cols-1')}>
          <div className={cx('flex flex-wrap items-center justify-between gap-x-6 gap-y-4', aside ? 'lg:col-span-7 lg:items-start' : 'lg:col-span-12')}>
            <p className="lead-text max-w-xl text-night-soft">{live ? 'Live from RBAC News. The stream starts muted: use the player’s volume control to hear it.' : text}</p>
            <a href={youtubeUrl} target="_blank" rel="noopener noreferrer" className="btn-live" data-tone="dark" onClick={outbound}>
              {onAir ? 'Watch on YouTube' : 'Open our YouTube channel'}
              <ArrowIcon size={15} />
            </a>
          </div>
          {aside && <div className="lg:col-span-5">{aside}</div>}
        </div>
      </div>
    </div>
  )
}
