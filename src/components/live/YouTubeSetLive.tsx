'use client'

import { useEffect, useRef } from 'react'
import { youtubeId } from '@/components/article/youtube'
import type { LiveFound } from './liveStore'
import { usePolledLive } from './usePolledLive'
import { loadYouTubeApi, type YouTubePlayer } from './youtubeApi'

/**
 * A YouTube live the newsroom set by hand (in the admin, or Sanity's Live status), from
 * /api/live-status: null when there is none, undefined when the site could not be reached.
 */
export async function fetchYouTubeSetLive(): Promise<LiveFound | null | undefined> {
  try {
    const response = await fetch('/api/live-status', { cache: 'no-store' })
    if (!response.ok) return undefined
    const status = (await response.json()) as { isLive?: boolean; platform?: string | null; title?: string; youtubeUrl?: string }
    const videoId = status.isLive && status.platform === 'youtube' ? youtubeId(status.youtubeUrl) : null
    return videoId ? { videoId, title: status.title || 'RBAC News Live', source: 'youtube' } : null
  } catch {
    return undefined
  }
}

/**
 * The YouTube live set by hand, if any. It wins over the channel check (useYouTubeLive); Facebook
 * still comes first, so pass `paused` while Facebook is live. `initial`, from the server, shows at
 * once. Call `drop` with the video's id when its player cannot play it.
 */
export function useYouTubeSetLive(paused = false, initial: LiveFound | null = null) {
  return usePolledLive(fetchYouTubeSetLive, paused, initial)
}

/**
 * YouTube's player for a live set by hand, filling the positioned box it is put in, muted. When
 * YouTube refuses to play the video here (private, removed, or embedding turned off) or the
 * broadcast ends, `onGone` is called, so the page shows its picture instead of an error.
 */
export function YouTubeLivePlayer({ videoId, onGone }: { videoId: string; onGone: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const gone = useRef(onGone)
  useEffect(() => {
    gone.current = onGone
  }, [onGone])

  useEffect(() => {
    const container = box.current
    if (!container) return
    let player: YouTubePlayer | null = null
    let cancelled = false
    // Visitors who asked for less motion or to save data press play themselves.
    const still =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)
    // The player replaces this element with its iframe, so it is created here and not by React.
    const mount = document.createElement('div')
    container.appendChild(mount)
    loadYouTubeApi().then(() => {
      if (cancelled || !window.YT) return
      player = new window.YT.Player(mount, {
        videoId,
        host: 'https://www.youtube-nocookie.com',
        width: '100%',
        height: '100%',
        playerVars: { autoplay: still ? 0 : 1, mute: 1, playsinline: 1, rel: 0, origin: window.location.origin },
        events: {
          onError: () => gone.current(),
          // 0: the broadcast has ended.
          onStateChange: (event) => {
            if (event.data === 0) gone.current()
          },
        },
      })
    })
    return () => {
      cancelled = true
      try {
        player?.destroy()
      } catch {
        // Already gone.
      }
      container.replaceChildren()
    }
  }, [videoId])

  return <div ref={box} data-youtube-live={videoId} className="absolute inset-0 bg-black [&>iframe]:absolute [&>iframe]:inset-0 [&>iframe]:h-full [&>iframe]:w-full" />
}
