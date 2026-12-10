'use client'

import { fetchFacebookLive } from './FacebookLive'
import { currentLive } from './liveStore'
import { fetchYouTubeSetLive } from './YouTubeSetLive'
import { loadYouTubeApi, type YouTubePlayer } from './youtubeApi'

/** What a check found: a broadcast, none, or no answer (offline, blocked). */
export type LiveCheck = 'live' | 'off' | 'unknown'

/** How long YouTube's player may take to say a stream is live now (as on the Live page). */
const CONFIRM_MS = 8_000
const GIVE_UP_MS = 12_000

/**
 * Asks YouTube's own player whether the channel is live now, as the Live page does: an embed of the
 * channel's live stream, inside `box` (which must be on screen, even if unseen), either reports a
 * broadcast playing live or nothing to play. The embed is removed afterwards.
 */
export function probeYouTubeChannel(channelId: string, box: HTMLElement): Promise<LiveCheck> {
  return new Promise((resolve) => {
    let settled = false
    let player: YouTubePlayer | null = null
    const timers: number[] = []
    const frame = document.createElement('iframe')
    const finish = (answer: LiveCheck) => {
      if (settled) return
      settled = true
      timers.forEach((id) => window.clearTimeout(id))
      try {
        player?.destroy()
      } catch {
        // Already gone.
      }
      frame.remove()
      resolve(answer)
    }
    frame.src = `https://www.youtube-nocookie.com/embed/live_stream?channel=${encodeURIComponent(channelId)}&enablejsapi=1&autoplay=1&mute=1&rel=0&playsinline=1&origin=${encodeURIComponent(window.location.origin)}`
    frame.allow = 'autoplay; encrypted-media'
    frame.title = 'Checking for a live stream'
    frame.tabIndex = -1
    frame.setAttribute('aria-hidden', 'true')
    frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;opacity:0;pointer-events:none'
    box.appendChild(frame)
    timers.push(window.setTimeout(() => finish('unknown'), GIVE_UP_MS))

    loadYouTubeApi().then(
      () => {
        if (settled || !window.YT) return finish('unknown')
        player = new window.YT.Player(frame, {
          events: {
            onReady: () => {
              const loaded = player?.getVideoData()
              // Off air, the embed has nothing to load and reports an unplayable placeholder.
              if (!loaded?.isPlayable || !loaded.video_id || loaded.video_id === 'live_stream') return finish('off')
              // Something loaded: wait for the player to say it is live now, not a stream scheduled for later.
              const started = Date.now()
              const confirm = () => {
                if (settled) return
                if (player?.getVideoData()?.isLive) return finish('live')
                if (Date.now() - started > CONFIRM_MS) return finish('off')
                timers.push(window.setTimeout(confirm, 300))
              }
              confirm()
            },
            onError: () => finish('off'),
          },
        })
      },
      () => finish('unknown'),
    )
  })
}

/**
 * Whether RBAC News is live anywhere now, in the order the site shows them: a broadcast a player on
 * this page already found, Facebook, a YouTube live set by hand in the admin, then the YouTube
 * channel (asked last: it takes a few seconds). `box` holds the channel check's unseen embed.
 */
export async function checkForLive(channelId: string | null, box: HTMLElement | null): Promise<LiveCheck> {
  if (currentLive()) return 'live'
  const [facebook, youtube] = await Promise.all([fetchFacebookLive(), fetchYouTubeSetLive()])
  if (facebook || youtube) return 'live'
  let channel: LiveCheck = 'off'
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
  if (channelId && box && !saveData) channel = await probeYouTubeChannel(channelId, box)
  if (channel === 'live') return 'live'
  return facebook === undefined || youtube === undefined || channel === 'unknown' ? 'unknown' : 'off'
}
