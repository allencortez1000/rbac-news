'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { trackEvent } from '@/lib/analytics'
import { FacebookPlayer, fetchFacebookLive } from './FacebookLive'
import { loadYouTubeApi, type YouTubePlayer } from './LiveStage'
import { announceLive, LIVE_SEEN_KEY, liveStore, onLiveChanged, useStagePlaying, type LiveFound } from './liveStore'

/** The Live page shows the stream full size; the mini player stays away from it. */
const LIVE_PAGE = '/live'
/** The home banner plays the stream itself for a visitor who starts there. */
const HOME = '/'
/** A remembered live stream older than this is not brought back. */
const SEEN_FOR_MS = 6 * 60 * 60 * 1000
const DISMISSED_KEY = 'rbac:live-dock-closed'
/** Where the visitor dragged the mini player to, for the rest of the visit. */
const SPOT_KEY = 'rbac:live-dock-spot'
/** The gap kept between the mini player and the edges of the window, in pixels. */
const EDGE = 8

function readSeen(): LiveFound | null {
  try {
    const raw = sessionStorage.getItem(LIVE_SEEN_KEY)
    if (!raw) return null
    const seen = JSON.parse(raw) as LiveFound & { at: number }
    if (!seen.videoId || Date.now() - seen.at >= SEEN_FOR_MS) return null
    return { videoId: seen.videoId, title: seen.title, source: seen.source, href: seen.href }
  } catch {
    return null
  }
}

/**
 * The live stream, small, in a corner of the screen. It appears only for a visitor who has been
 * watching: once the home banner or the Live page has found RBAC live (on YouTube or Facebook), moving to any
 * other page, the home page included, keeps the stream playing here (on the home page the banner
 * then shows the picture, so only one player plays). It goes away on the Live page, which shows the
 * stream full size, when the broadcast ends, or when the visitor closes it.
 */
export function LiveDock() {
  const pathname = usePathname()
  const stagePlaying = useStagePlaying()
  const [live, setLive] = useState<LiveFound | null>(null)
  const [closed, setClosed] = useState<string | null>(null)
  // Whether the stream follows the visitor: set when they move on from the page where it was playing.
  const [following, setFollowing] = useState(false)
  const lastPath = useRef<string | null>(null)

  useEffect(() => {
    try {
      setClosed(sessionStorage.getItem(DISMISSED_KEY))
    } catch {
      // Storage unavailable.
    }
    const onLive = (event: Event) => {
      const detail = (event as CustomEvent<LiveFound | false>).detail
      if (detail && detail.videoId) {
        setLive(detail)
      } else {
        // The broadcast has ended.
        setLive(null)
        setFollowing(false)
      }
    }
    window.addEventListener('rbac:live', onLive)
    return () => window.removeEventListener('rbac:live', onLive)
  }, [])

  useEffect(() => {
    if (lastPath.current === pathname) return
    const firstPage = lastPath.current === null
    lastPath.current = pathname
    // A visit that starts on the home or Live page watches the stream there, full size.
    if (firstPage && (pathname === HOME || pathname === LIVE_PAGE)) return
    const seen = readSeen()
    setFollowing(Boolean(seen))
    if (seen) setLive((current) => (current?.videoId === seen.videoId ? current : seen))
  }, [pathname])

  const open = Boolean(live && following && pathname !== LIVE_PAGE && closed !== live.videoId)
  useEffect(() => {
    liveStore.setDock(open)
  }, [open])
  useEffect(() => () => liveStore.setDock(false), [])

  // A full-size player on this page is already showing the stream.
  if (!open || !live || stagePlaying) return null
  return (
    <MiniPlayer
      key={live.videoId}
      live={live}
      onEnded={() => {
        setLive(null)
        setFollowing(false)
        // The masthead's live dot goes idle too.
        announceLive(false)
      }}
      onClose={() => {
        setClosed(live.videoId)
        try {
          sessionStorage.setItem(DISMISSED_KEY, live.videoId)
        } catch {
          // Storage unavailable.
        }
        trackEvent('live_dock_closed', {})
      }}
    />
  )
}

interface Spot {
  x: number
  y: number
}

function readSpot(): Spot | null {
  try {
    const spot = JSON.parse(sessionStorage.getItem(SPOT_KEY) ?? 'null') as Spot | null
    return spot && Number.isFinite(spot.x) && Number.isFinite(spot.y) ? spot : null
  } catch {
    return null
  }
}

/** Chrome and Edge on computers can open a small always-on-top window that stays when the visitor switches tabs. */
interface DocumentPictureInPicture {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>
}
const documentPip = () => (window as Window & { documentPictureInPicture?: DocumentPictureInPicture }).documentPictureInPicture

function MiniPlayer({ live, onEnded, onClose }: { live: LiveFound; onEnded: () => void; onClose: () => void }) {
  // A Facebook broadcast plays in Facebook's own player; a YouTube one in YouTube's.
  const facebook = live.source === 'facebook' && live.href ? live.href : null
  const card = useRef<HTMLElement>(null)
  const box = useRef<HTMLDivElement>(null)
  // The latest callback, so the player is not rebuilt (and the stream not restarted) on every page change.
  const ended = useRef(onEnded)
  ended.current = onEnded

  // Null: the default corner. Otherwise the top-left corner of the card, in pixels from the window's.
  const [spot, setSpot] = useState<Spot | null>(null)
  const [dragging, setDragging] = useState(false)
  const grab = useRef<{ dx: number; dy: number } | null>(null)

  const [canPopOut, setCanPopOut] = useState(false)
  const [poppedOut, setPoppedOut] = useState(false)
  const popup = useRef<Window | null>(null)
  const mounted = useRef(true)

  /** A spot moved inside the window, so the card can never be dragged out of reach. */
  const fit = useCallback((x: number, y: number): Spot => {
    const width = card.current?.offsetWidth ?? 0
    const height = card.current?.offsetHeight ?? 0
    const maxX = Math.max(EDGE, document.documentElement.clientWidth - width - EDGE)
    const maxY = Math.max(EDGE, window.innerHeight - height - EDGE)
    return { x: Math.round(Math.min(Math.max(EDGE, x), maxX)), y: Math.round(Math.min(Math.max(EDGE, y), maxY)) }
  }, [])

  useEffect(() => {
    mounted.current = true
    const saved = readSpot()
    if (saved) setSpot(fit(saved.x, saved.y))
    setCanPopOut(Boolean(documentPip()) && window.isSecureContext)
    const onResize = () => setSpot((current) => current && fit(current.x, current.y))
    window.addEventListener('resize', onResize)
    return () => {
      mounted.current = false
      window.removeEventListener('resize', onResize)
      // The pop-out window belongs to the mini player: it closes with it (on the Live page, or when closed).
      popup.current?.close()
      popup.current = null
    }
  }, [fit])

  // The card changes height when the stream pops out or comes back: keep it inside the window.
  useEffect(() => {
    setSpot((current) => current && fit(current.x, current.y))
  }, [poppedOut, fit])

  useEffect(() => {
    if (dragging) return
    try {
      if (spot) sessionStorage.setItem(SPOT_KEY, JSON.stringify(spot))
      else sessionStorage.removeItem(SPOT_KEY)
    } catch {
      // Storage unavailable: the card stays where it is for this page view.
    }
  }, [spot, dragging])

  useEffect(() => {
    const container = box.current
    if (!container || poppedOut || facebook) return
    let player: YouTubePlayer | null = null
    let cancelled = false
    const timers: number[] = []
    // The player replaces this element with its iframe, so it is created here and not by React.
    const mount = document.createElement('div')
    container.appendChild(mount)
    loadYouTubeApi().then(() => {
      if (cancelled || !window.YT) return
      player = new window.YT.Player(mount, {
        videoId: live.videoId,
        host: 'https://www.youtube-nocookie.com',
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, origin: window.location.origin },
        events: {
          onReady: () => {
            player?.playVideo()
            // Sound if the browser allows it after the visitor's click; muted otherwise, as browsers require.
            timers.push(
              window.setTimeout(() => {
                const state = player?.getPlayerState()
                if (state !== 1 && state !== 3) {
                  player?.mute()
                  player?.playVideo()
                }
              }, 1500),
            )
          },
          // 0: the broadcast has ended.
          onStateChange: (event) => {
            if (event.data === 0) ended.current()
          },
          onError: () => ended.current(),
        },
      })
    })
    return () => {
      cancelled = true
      timers.forEach((id) => window.clearTimeout(id))
      try {
        player?.destroy()
      } catch {
        // Already gone.
      }
      container.replaceChildren()
    }
  }, [live.videoId, poppedOut, facebook])

  // Facebook's player does not say when a broadcast ends: ask the site every two minutes, and at
  // once when an editor ends or changes the live in the admin in another tab.
  useEffect(() => {
    if (!facebook) return
    let timer = 0
    let stopped = false
    const check = async () => {
      window.clearTimeout(timer)
      const found = await fetchFacebookLive()
      if (stopped) return
      if (found === null || (found && found.href !== facebook)) ended.current()
      else timer = window.setTimeout(check, 120_000)
    }
    timer = window.setTimeout(check, 120_000)
    let again = 0
    const stopListening = onLiveChanged(() => {
      void check()
      window.clearTimeout(again)
      again = window.setTimeout(() => void check(), 35_000)
    })
    return () => {
      stopped = true
      window.clearTimeout(timer)
      window.clearTimeout(again)
      stopListening()
    }
  }, [facebook])

  const popOut = useCallback(async () => {
    const pip = documentPip()
    if (!pip || popup.current) return
    try {
      const win = await pip.requestWindow({ width: 480, height: 270 })
      if (!mounted.current) {
        win.close()
        return
      }
      popup.current = win
      const doc = win.document
      doc.title = `Live: ${live.title}`
      const style = doc.createElement('style')
      style.textContent = 'html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{display:block;width:100%;height:100%;border:0}'
      doc.head.append(style)
      // The player is a page of this site: YouTube needs a real address to show an embedded video.
      const frame = doc.createElement('iframe')
      frame.src = `${window.location.origin}/live/popout?v=${encodeURIComponent(live.videoId)}`
      frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'
      frame.title = live.title
      doc.body.append(frame)
      // Closed, or sent "back to tab": the stream returns to the corner.
      win.addEventListener(
        'pagehide',
        () => {
          popup.current = null
          if (mounted.current) setPoppedOut(false)
        },
        { once: true },
      )
      setPoppedOut(true)
      trackEvent('live_dock_popout', {})
    } catch {
      // The browser refused (no click to allow it): the stream stays in the corner.
    }
  }, [live.videoId, live.title])

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target as Element).closest('a, button:not([data-grip])')) return
    const rect = card.current?.getBoundingClientRect()
    if (!rect) return
    grab.current = { dx: event.clientX - rect.left, dy: event.clientY - rect.top }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const at = grab.current
    if (at) setSpot(fit(event.clientX - at.dx, event.clientY - at.dy))
  }
  const onPointerEnd = () => {
    if (!grab.current) return
    grab.current = null
    setDragging(false)
  }
  const onGripKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 80 : 20
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    const move = moves[event.key]
    const rect = card.current?.getBoundingClientRect()
    if (!move || !rect) return
    event.preventDefault()
    setSpot(fit(rect.left + move[0], rect.top + move[1]))
  }

  return (
    <aside
      ref={card}
      aria-label={`Live now: ${live.title}`}
      data-surface="night"
      style={spot ? { left: spot.x, top: spot.y, right: 'auto', bottom: 'auto' } : undefined}
      className={`fixed bottom-2 right-2 z-50 w-[calc(100vw-1rem)] overflow-hidden rounded-[3px] bg-night text-white shadow-[0_16px_48px_-12px_rgba(0,0,0,0.6)] sm:bottom-4 sm:right-4 sm:w-[380px] ${dragging ? 'ring-2 ring-white/40' : ''}`}
    >
      <div
        className={`flex touch-none select-none items-center gap-1 py-1 pl-1 pr-1 ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onDoubleClick={(event) => {
          if (!(event.target as Element).closest('a, button:not([data-grip])')) setSpot(null)
        }}
        title="Drag to move. Double-click to put it back in the corner."
      >
        <button
          type="button"
          data-grip
          onKeyDown={onGripKey}
          aria-label="Move the live player: use the arrow keys"
          className="grid h-11 w-7 shrink-0 cursor-[inherit] place-items-center text-white/60 hover:text-white"
        >
          <svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true">
            <circle cx="2" cy="2" r="1.5" />
            <circle cx="8" cy="2" r="1.5" />
            <circle cx="2" cy="8" r="1.5" />
            <circle cx="8" cy="8" r="1.5" />
            <circle cx="2" cy="14" r="1.5" />
            <circle cx="8" cy="14" r="1.5" />
          </svg>
        </button>
        <span className="chip shrink-0">
          <span className="live-dot" aria-hidden="true" />
          Live
        </span>
        <p className="min-w-0 flex-1 truncate pl-1 text-[14px] font-medium">{live.title}</p>
        {canPopOut && !poppedOut && !facebook && (
          <button
            type="button"
            onClick={() => void popOut()}
            aria-label="Pop out: keep watching in a small window over other tabs"
            title="Pop out: keep watching over other tabs"
            className="grid h-11 w-10 shrink-0 place-items-center text-white/80 hover:text-white"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
              <rect x="2.5" y="4.5" width="19" height="15" rx="1.5" />
              <rect x="12" y="12" width="7" height="5" fill="currentColor" stroke="none" />
            </svg>
          </button>
        )}
        <Link href="/live" aria-label="Watch full size on the Live page" title="Watch full size" className="grid h-11 w-10 shrink-0 place-items-center text-white/80 hover:text-white">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
          </svg>
        </Link>
        <button type="button" onClick={onClose} aria-label="Close the live player" title="Close" className="grid h-11 w-10 shrink-0 place-items-center text-white/80 hover:text-white">
          <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      {/* Separate keys: the player's box is filled outside React and must never be reused for the note. */}
      {poppedOut ? (
        <div key="popped-out" className="flex items-center justify-between gap-3 px-3 pb-3 text-[13px] text-white/75">
          <span>Playing in a pop-out window.</span>
          <button type="button" onClick={() => popup.current?.close()} className="min-h-11 font-semibold text-white underline underline-offset-2">
            Bring it back
          </button>
        </div>
      ) : facebook ? (
        <div key="facebook" className={`relative aspect-video w-full bg-black ${dragging ? 'pointer-events-none' : ''}`}>
          <FacebookPlayer href={facebook} title={live.title} />
        </div>
      ) : (
        <div
          key="player"
          ref={box}
          className={`relative aspect-video w-full bg-black [&>iframe]:absolute [&>iframe]:inset-0 [&>iframe]:h-full [&>iframe]:w-full ${dragging ? 'pointer-events-none' : ''}`}
        />
      )}
    </aside>
  )
}
