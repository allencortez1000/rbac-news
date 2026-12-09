'use client'

import { useEffect, useRef, useState } from 'react'
import { trackEvent } from '@/lib/analytics'
import { cx } from '@/lib/cx'
import { facebookPlayerSrc, type FacebookLive } from '@/lib/facebook-live'
import { announceLive, liveStore } from './liveStore'

/** How often an open, visible page asks again. */
const RECHECK_MS = 120_000

/** The Facebook broadcast on now: null when there is none, undefined when the site could not be reached. */
export async function fetchFacebookLive(): Promise<FacebookLive | null | undefined> {
  try {
    const response = await fetch('/api/live/facebook', { cache: 'no-store' })
    if (!response.ok) return undefined
    const body = (await response.json()) as { live?: FacebookLive | null }
    return body.live?.href ? body.live : null
  } catch {
    return undefined
  }
}

/**
 * Whether RBAC News is live on Facebook: asked on arrival, again every two minutes while the page
 * is open and visible, and when the visitor comes back to the tab. `paused` stops it (for example
 * while YouTube is live, which comes first, or while the mini player is already playing).
 */
export function useFacebookLive(paused = false): FacebookLive | null {
  const [live, setLive] = useState<FacebookLive | null>(null)
  // The broadcast this page is showing, if any.
  const showing = useRef<string | null>(null)

  useEffect(() => {
    if (paused) return
    let cancelled = false
    let timer = 0

    const show = (found: FacebookLive | null) => {
      const was = showing.current
      if ((found?.href ?? null) === was) return
      if (was) liveStore.stageStopped()
      showing.current = found?.href ?? null
      setLive(found)
      if (found) {
        liveStore.stageStarted()
        announceLive({ videoId: found.href, title: found.title, source: 'facebook', href: found.href })
        trackEvent('live_detected', { source: 'facebook' })
      } else if (was) {
        announceLive(false)
      }
    }
    const check = async () => {
      window.clearTimeout(timer)
      const found = await fetchFacebookLive()
      if (cancelled) return
      // Not reachable: keep what is on screen and ask again later.
      if (found !== undefined) show(found)
      timer = window.setTimeout(() => {
        if (document.visibilityState === 'visible') void check()
      }, RECHECK_MS)
    }
    void check()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      if (showing.current) {
        liveStore.stageStopped()
        showing.current = null
        setLive(null)
      }
    }
  }, [paused])

  return live
}

/**
 * Facebook's own player for a broadcast, filling the positioned box it is put in. Facebook sizes
 * its player from the address, so the box is measured first. It starts muted where Facebook
 * allows it to start by itself; otherwise the visitor presses play.
 */
export function FacebookPlayer({ href, title, className }: { href: string; title: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)

  useEffect(() => {
    const rect = box.current?.getBoundingClientRect()
    if (rect) setSize({ width: Math.max(220, rect.width), height: Math.max(124, rect.height) })
  }, [href])

  return (
    <div ref={box} className={cx('absolute inset-0 bg-black', className)}>
      {size && (
        <iframe
          src={facebookPlayerSrc(href, size.width, size.height)}
          title={`${title} (Facebook Live)`}
          allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen"
          allowFullScreen
          scrolling="no"
          className="absolute inset-0 h-full w-full border-0"
        />
      )}
    </div>
  )
}
