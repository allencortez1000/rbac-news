'use client'

/** The little of YouTube's IFrame Player API the live players use. */
interface YouTubeVideoData {
  video_id?: string
  title?: string
  isPlayable?: boolean
  isLive?: boolean
}
export interface YouTubePlayer {
  getVideoData(): YouTubeVideoData | undefined
  getPlayerState(): number
  playVideo(): void
  pauseVideo(): void
  mute(): void
  destroy(): void
}
interface YouTubeApi {
  Player: new (
    element: HTMLElement,
    options: {
      videoId?: string
      host?: string
      width?: string | number
      height?: string | number
      playerVars?: Record<string, string | number>
      events: { onReady?: () => void; onError?: () => void; onStateChange?: (event: { data: number }) => void }
    },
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
export function loadYouTubeApi(): Promise<void> {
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
