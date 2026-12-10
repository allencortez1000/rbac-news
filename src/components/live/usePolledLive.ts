'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { trackEvent } from '@/lib/analytics'
import { announceLive, liveStore, onLiveChanged, type LiveFound } from './liveStore'

/** How often an open, visible page asks again. */
const RECHECK_MS = 120_000

/**
 * A broadcast the site is told about: on Facebook, or on YouTube when it was set by hand. `ask`
 * answers with the broadcast on now, null when there is none, or undefined when the site could
 * not be reached (what is on screen then stays). It is asked on arrival, again every two minutes
 * while the page is open and visible, when the visitor comes back to the tab, and at once when an
 * editor saves or ends a live in the admin in another tab of this browser. While one is
 * found, this page counts as playing it, and the masthead and the mini player are told.
 *
 * `paused` stops it (while a broadcast that comes first is on, or while the mini player already
 * plays). `initial`, the server's answer, is shown at once. The returned `drop` takes a broadcast
 * off this page for good, when its player says it cannot be played or has ended.
 */
export function usePolledLive(
  ask: () => Promise<LiveFound | null | undefined>,
  paused = false,
  initial: LiveFound | null = null,
): [LiveFound | null, (videoId: string) => void] {
  const [live, setLive] = useState<LiveFound | null>(paused ? null : initial)
  // The broadcast this page is showing, if any, and those its player refused.
  const showing = useRef<string | null>(null)
  const dropped = useRef(new Set<string>())
  const showRef = useRef<(found: LiveFound | null) => void>(() => undefined)

  useEffect(() => {
    if (paused) return
    let cancelled = false
    let timer = 0

    const show = (answer: LiveFound | null) => {
      const found = answer && !dropped.current.has(answer.videoId) ? answer : null
      const was = showing.current
      if ((found?.videoId ?? null) === was) return
      if (was) liveStore.stageStopped()
      showing.current = found?.videoId ?? null
      setLive(found)
      if (found) {
        liveStore.stageStarted()
        announceLive(found)
        trackEvent('live_detected', { source: found.source ?? 'youtube' })
      } else if (was) {
        announceLive(false)
      }
    }
    showRef.current = show
    const check = async () => {
      window.clearTimeout(timer)
      const found = await ask()
      if (cancelled) return
      if (found !== undefined) show(found)
      timer = window.setTimeout(() => {
        if (document.visibilityState === 'visible') void check()
      }, RECHECK_MS)
    }
    if (initial) show(initial)
    void check()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check()
    }
    document.addEventListener('visibilitychange', onVisible)
    // Told of a change in the admin: ask now, and again once the host's cache of the answer (30 s on Netlify) has passed.
    let again = 0
    const stopListening = onLiveChanged(() => {
      void check()
      window.clearTimeout(again)
      again = window.setTimeout(() => void check(), 35_000)
    })
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.clearTimeout(again)
      stopListening()
      showRef.current = () => undefined
      if (showing.current) {
        liveStore.stageStopped()
        showing.current = null
        setLive(null)
      }
    }
    // `initial` only matters when the check starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask, paused])

  const drop = useCallback((videoId: string) => {
    dropped.current.add(videoId)
    if (showing.current === videoId) showRef.current(null)
  }, [])

  return [live, drop]
}
