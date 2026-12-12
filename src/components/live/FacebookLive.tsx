'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { cx } from '@/lib/cx'
import { facebookPlayerSrc, type FacebookLive } from '@/lib/facebook-live'
import type { LiveFound } from './liveStore'
import { usePolledLive } from './usePolledLive'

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

async function askFacebook(): Promise<LiveFound | null | undefined> {
  const found = await fetchFacebookLive()
  return found ? { videoId: found.href, title: found.title, source: 'facebook', href: found.href } : found
}

/**
 * Whether RBAC News is live on Facebook: asked on arrival, again every two minutes while the page
 * is open and visible, and when the visitor comes back to the tab (see usePolledLive). `paused`
 * stops it (for example while the mini player is already playing).
 */
export function useFacebookLive(paused = false): FacebookLive | null {
  const [found] = usePolledLive(askFacebook, paused)
  return useMemo(() => (found?.href ? { href: found.href, title: found.title } : null), [found])
}

/**
 * Facebook's own player for a broadcast, filling the positioned box it is put in. Facebook sizes
 * its player from the address, so the box is measured first. It starts muted where Facebook
 * allows it to start by itself; otherwise the visitor presses play.
 */
export function FacebookPlayer({ href, title, className, live = true }: { href: string; title: string; className?: string; live?: boolean }) {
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
          title={live ? `${title} (Facebook Live)` : `${title} (Facebook video)`}
          allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen"
          allowFullScreen
          scrolling="no"
          className="absolute inset-0 h-full w-full border-0"
        />
      )}
    </div>
  )
}
