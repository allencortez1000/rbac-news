'use client'

/**
 * Where the visitor is in the seasonal greeting, for the rest of the visit (in the tab's session
 * storage). The home page's player keeps it; the small player in the corner picks it up on the next
 * page (LiveDock), and the home page again when the visitor comes back. Only a greeting that was
 * playing follows the visitor: one they paused stays on the home page.
 */
const KEY = 'rbac:seasonal-seen'
/** A greeting watched longer ago than this does not follow the visitor. */
const SEEN_FOR_MS = 6 * 60 * 60 * 1000

export interface SeasonalSeen {
  url: string
  /** How far into an uploaded video, in seconds. */
  time: number
  /** The visitor turned the sound on (kept while the browser makes it start muted). */
  sound: boolean
  /** Playing, or stopped only because it left the screen or the page; false once the visitor paused it. */
  playing: boolean
}

export function readSeasonalSeen(url: string): SeasonalSeen | null {
  try {
    const seen = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as (SeasonalSeen & { at: number }) | null
    if (!seen || seen.url !== url || !(Date.now() - seen.at < SEEN_FOR_MS)) return null
    return { url: seen.url, time: Math.max(0, Number(seen.time) || 0), sound: seen.sound === true, playing: seen.playing === true }
  } catch {
    return null
  }
}

export function writeSeasonalSeen(seen: SeasonalSeen) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...seen, at: Date.now() }))
  } catch {
    // Storage unavailable: the greeting stays on the home page.
  }
}

/** Visitors who asked for less motion or to save data press play themselves, and the greeting does not follow them. */
export function quietVisitor(): boolean {
  return (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)
  )
}

/**
 * An uploaded greeting played where the visitor left it, and kept (see SeasonalSeen) while `file`
 * plays it: `start` loads and plays it, `pause` pauses it for the page (it left the screen), which
 * is not the visitor's pause, and `stop` saves a last time, for when the player leaves the page.
 */
export function seasonalPlayback(file: HTMLVideoElement, url: string) {
  const seen = readSeasonalSeen(url)
  let playing = seen?.playing ?? false
  let sound = seen?.sound ?? false
  // The next pause or mute is the page's, not the visitor's; and before `start`, the sound is only the markup's.
  let pausedHere = false
  let mutedHere = false
  let started = false
  let savedAt = 0

  const save = () => writeSeasonalSeen({ url, time: file.currentTime || 0, sound, playing })
  const onPlay = () => {
    playing = true
    save()
  }
  const onPause = () => {
    // A player taken off the page pauses too (after it has gone).
    if (pausedHere || !file.isConnected) pausedHere = false
    else playing = false
    save()
  }
  const onTime = () => {
    if (Date.now() - savedAt < 1000) return
    savedAt = Date.now()
    save()
  }
  const onVolume = () => {
    if (!started) return
    if (mutedHere) {
      mutedHere = false
      return
    }
    sound = !file.muted && file.volume > 0
    save()
  }
  file.addEventListener('play', onPlay)
  file.addEventListener('pause', onPause)
  file.addEventListener('timeupdate', onTime)
  file.addEventListener('volumechange', onVolume)

  return {
    /** Gives the video its address (only now, so nothing loads before it is wanted) where the visitor left it, and plays it unless `play` is false. */
    start(play = true) {
      started = true
      if (file.getAttribute('src') !== url) {
        file.src = url
        if (seen?.time) file.currentTime = seen.time
        if (sound) file.muted = false
      }
      if (!play) return
      file.play().catch((error: unknown) => {
        // Sound the browser refuses without a click on this page: muted, as browsers allow.
        if (file.muted || (error as Error | null)?.name !== 'NotAllowedError') return
        mutedHere = true
        file.muted = true
        file.play().catch(() => undefined)
      })
    },
    pause() {
      if (file.paused) return
      pausedHere = true
      file.pause()
    },
    stop() {
      file.removeEventListener('play', onPlay)
      file.removeEventListener('pause', onPause)
      file.removeEventListener('timeupdate', onTime)
      file.removeEventListener('volumechange', onVolume)
      save()
    },
  }
}
