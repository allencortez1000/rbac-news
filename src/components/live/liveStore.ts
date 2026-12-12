'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'

/**
 * Who is playing the live stream right now, so that only one player plays at a time:
 * - stages: the full-size players on the home banner and the Live page, while they show the stream;
 * - dock: the mini player in the corner, while it is open.
 * The mini player steps aside while a stage plays; the home banner stays still while the mini player is open.
 */
/** What a live check found, for the masthead and the mini player that takes over on other pages. */
export interface LiveFound {
  /** YouTube's video id; for Facebook, the broadcast's address. */
  videoId: string
  title: string
  /** Where the broadcast is. Absent means YouTube. */
  source?: 'youtube' | 'facebook'
  /** Facebook: the broadcast's address on facebook.com. */
  href?: string
}
/** Remembered for the rest of the visit: the live stream this visitor has been watching. */
export const LIVE_SEEN_KEY = 'rbac:live-seen'

let announced: LiveFound | null = null

/** The broadcast a player on this page last found, if it has not ended since. */
export const currentLive = (): LiveFound | null => announced

/**
 * Where RBAC is live now, or null: the one thing every live mark follows (the red dots, "Live
 * now", Watch Live!). A broadcast a player on this page found comes first; otherwise the live the
 * newsroom set in the admin, as the server read it (setByHand).
 */
export function useLiveNow(setByHand: 'facebook' | 'youtube' | null): 'facebook' | 'youtube' | null {
  const [found, setFound] = useState<'facebook' | 'youtube' | null>(null)
  useEffect(() => {
    const where = (live: LiveFound | null) => (live ? (live.source === 'facebook' ? 'facebook' : 'youtube') : null)
    setFound(where(currentLive()))
    const onLive = (event: Event) => setFound(where((event as CustomEvent<LiveFound | false>).detail || null))
    window.addEventListener('rbac:live', onLive)
    return () => window.removeEventListener('rbac:live', onLive)
  }, [])
  return found ?? setByHand
}

/** Tells the masthead and the mini player that a broadcast was found (or has ended), and remembers it for the visit. */
export function announceLive(found: LiveFound | false) {
  announced = found || null
  window.dispatchEvent(new CustomEvent('rbac:live', { detail: found }))
  try {
    if (found) sessionStorage.setItem(LIVE_SEEN_KEY, JSON.stringify({ ...found, at: Date.now() }))
    else sessionStorage.removeItem(LIVE_SEEN_KEY)
  } catch {
    // Storage unavailable: the mini player then only follows within this page view.
  }
}

const CHANGED_CHANNEL = 'rbac:live-changed'

/**
 * Tells this browser's other tabs of the site that an editor saved or ended a live in the admin,
 * so they ask again at once instead of at their next two-minute check.
 */
export function announceLiveChanged() {
  if (typeof BroadcastChannel === 'undefined') return
  const channel = new BroadcastChannel(CHANGED_CHANNEL)
  channel.postMessage('changed')
  channel.close()
}

/** Calls `callback` when an editor saves or ends a live in another tab of this browser; returns the way to stop. */
export function onLiveChanged(callback: () => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => undefined
  const channel = new BroadcastChannel(CHANGED_CHANNEL)
  channel.onmessage = () => callback()
  return () => channel.close()
}

let stages = 0
let dock = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())

export const liveStore = {
  stageStarted() {
    stages += 1
    emit()
  },
  stageStopped() {
    stages = Math.max(0, stages - 1)
    emit()
  },
  setDock(open: boolean) {
    if (dock === open) return
    dock = open
    emit()
  },
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** True while a full-size player on this page is showing the stream. */
export function useStagePlaying(): boolean {
  return useSyncExternalStore(subscribe, () => stages > 0, () => false)
}

/** True while the mini player is open. */
export function useDockOpen(): boolean {
  return useSyncExternalStore(subscribe, () => dock, () => false)
}
