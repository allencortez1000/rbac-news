'use client'

import { useCallback, useSyncExternalStore } from 'react'
import type { SeasonalVideo } from '@/lib/content/types'
import { currentTime } from '@/lib/now'
import { seasonalWithin } from '@/lib/supabase/rows'

// The longest that setTimeout waits (about 24.8 days): a longer wait would end at once.
const LONGEST_WAIT = 2 ** 31 - 1

/**
 * The seasonal greeting while it is within its dates, by the visitor's clock, wherever it plays (the
 * home page's banner and Live slot, and the corner of the next pages): it comes at its start and
 * goes at its end, at the minute set in the admin (asked for on December 14, 2026). It does so on a
 * page open since before as on one the host kept from before (the home page is kept up to five
 * minutes). Until the page has started, it is as the site read it, as the page was drawn.
 */
export function useSeasonalNow(video: SeasonalVideo | null): SeasonalVideo | null {
  const startsAt = video?.startsAt ?? null
  const endsAt = video?.endsAt ?? null
  const subscribe = useCallback(
    (changed: () => void) => {
      let timer = 0
      // Wakes just after the next of its start and end, and when the visitor comes back to the
      // tab, since a hidden tab's timers may be held back.
      const wake = () => {
        window.clearTimeout(timer)
        const now = currentTime().getTime()
        const ahead = [startsAt, endsAt].map((at) => (at ? Date.parse(at) : Number.NaN)).filter((at) => at > now)
        if (ahead.length === 0) return
        timer = window.setTimeout(
          () => {
            changed()
            wake()
          },
          Math.min(Math.min(...ahead) - now + 100, LONGEST_WAIT),
        )
      }
      const onVisible = () => {
        if (document.visibilityState !== 'visible') return
        changed()
        wake()
      }
      wake()
      document.addEventListener('visibilitychange', onVisible)
      return () => {
        window.clearTimeout(timer)
        document.removeEventListener('visibilitychange', onVisible)
      }
    },
    [startsAt, endsAt],
  )
  const showing = useSyncExternalStore(
    subscribe,
    () => Boolean(video && seasonalWithin(video, currentTime())),
    () => Boolean(video?.showing),
  )
  return showing ? video : null
}
