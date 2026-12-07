'use client'

import { useEffect, useState } from 'react'
import { trackEvent } from '@/lib/analytics'
import { cx } from '@/lib/cx'

interface LiteYouTubeProps {
  videoId?: string | null
  /** Embeds the channel's current live stream when there is no video id. */
  channelId?: string | null
  title: string
  /** Start muted as soon as the page loads, unless the visitor prefers less motion or saves data. */
  autoplay?: boolean
  poster?: string | null
  className?: string
}

/** A YouTube poster with a play button; the player iframe only loads once it is pressed. */
export function LiteYouTube({ videoId, channelId, title, autoplay, poster, className }: LiteYouTubeProps) {
  const [active, setActive] = useState(false)

  useEffect(() => {
    if (!autoplay) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    if (!reducedMotion && !saveData) setActive(true)
  }, [autoplay])

  const src = videoId
    ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1${autoplay ? '&mute=1' : ''}&rel=0`
    : `https://www.youtube-nocookie.com/embed/live_stream?channel=${channelId}&autoplay=1${autoplay ? '&mute=1' : ''}`
  const thumbnail = poster ?? (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null)

  return (
    <div className={cx('relative aspect-video w-full overflow-hidden bg-night', className)}>
      {active ? (
        <iframe
          src={src}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      ) : (
        <button
          type="button"
          onClick={() => {
            setActive(true)
            trackEvent('youtube_play', { title })
          }}
          aria-label={`Play video: ${title}`}
          className="group absolute inset-0 grid w-full place-items-center"
        >
          {thumbnail ? (
            // A plain <img>: YouTube serves the poster at a fixed size, there is nothing to optimise.
            <img src={thumbnail} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80 transition-opacity group-hover:opacity-100" loading="lazy" />
          ) : (
            <img
              src="/brand/logo-mark-white.svg"
              alt=""
              loading="lazy"
              className="absolute left-1/2 top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-[160%] opacity-30"
            />
          )}
          <span className="relative grid h-16 w-16 place-items-center rounded-[3px] bg-rbac-red text-white transition-transform duration-300 ease-editorial group-hover:scale-105">
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" className="translate-x-0.5">
              <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
            </svg>
          </span>
        </button>
      )}
    </div>
  )
}
