'use client'

import { useEffect, useRef, useState } from 'react'
import { youtubeId } from '@/components/article/youtube'
import { FacebookPlayer } from '@/components/live/FacebookLive'
import type { SeasonalVideo } from '@/lib/content/types'
import { quietVisitor, seasonalPlayback, writeSeasonalSeen } from './seasonalSeen'

/**
 * The seasonal greeting video (the head's review, R7), in the home page's banner or Live slot,
 * filling the positioned box it is put in. Like an ad, it plays without sound and without the
 * player's buttons, over and over (asked for on December 14, 2026). It loads and starts only once
 * the box is on screen, so visitors who never scroll that far do not download it; an uploaded video
 * pauses again when the box leaves the screen, and starts where the visitor left it
 * (seasonalSeen.ts). Playing, it follows the visitor to the next page, small in a corner (LiveDock).
 * Visitors who asked for less motion or to save data get the player's buttons and press play
 * themselves, as with the banner's live player, and it does not follow them. Never a LIVE badge.
 */
export function SeasonalPlayer({ video }: { video: SeasonalVideo }) {
  const box = useRef<HTMLDivElement>(null)
  const player = useRef<HTMLVideoElement>(null)
  const [seen, setSeen] = useState(false)
  const [still, setStill] = useState(false)
  const title = video.title || 'A greeting from RBAC News'

  useEffect(() => {
    const element = box.current
    if (!element) return
    const quiet = quietVisitor()
    setStill(quiet)
    const file = player.current
    const playback = file && !quiet ? seasonalPlayback(file, video.url) : null
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setSeen(true)
        if (!file) return
        if (!entry.isIntersecting) return playback ? playback.pause() : file.pause()
        if (playback) return playback.start()
        // Given its address here, not in the markup, so nothing loads before the box is on screen.
        if (file.getAttribute('src') !== video.url) file.src = video.url
      },
      { threshold: 0.5 },
    )
    observer.observe(element)
    return () => {
      observer.disconnect()
      playback?.stop()
    }
  }, [video.url])

  // A video on YouTube or Facebook follows the visitor once it has started here (from its beginning, in the corner).
  useEffect(() => {
    if (seen && !still && video.kind !== 'file') writeSeasonalSeen({ url: video.url, time: 0, sound: false, playing: true })
  }, [seen, still, video.kind, video.url])

  const id = video.kind === 'youtube' ? youtubeId(video.url) : null
  return (
    <div ref={box} className="absolute inset-0 bg-black">
      {video.kind === 'file' && (
        <video
          ref={player}
          muted
          loop
          playsInline
          controls={still}
          disablePictureInPicture
          disableRemotePlayback
          preload={still ? 'metadata' : 'none'}
          aria-label={title}
          className="absolute inset-0 h-full w-full object-contain"
        />
      )}
      {seen && id && (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=${still ? 0 : 1}&controls=${still ? 1 : 0}&mute=1&playsinline=1&rel=0&loop=1&playlist=${id}`}
          title={`${title} (YouTube video)`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          tabIndex={still ? undefined : -1}
          className={`absolute inset-0 h-full w-full border-0 ${still ? '' : 'pointer-events-none'}`}
        />
      )}
      {seen && video.kind === 'facebook' && <FacebookPlayer href={video.url} title={title} live={false} />}
    </div>
  )
}
