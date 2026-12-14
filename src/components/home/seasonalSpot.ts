'use client'

import { useSyncExternalStore } from 'react'
import type { SeasonalVideo } from '@/lib/content/types'

/**
 * Where the home page plays the seasonal greeting (the head's review, R7): in the banner while
 * nothing is live, and in the Live band's slot while RBAC is live, since the live then takes the
 * banner. The banner decides, as it is where the live plays and it also finds the lives nobody set
 * in the admin; the band follows. Until the banner has said (on the server, or on a page without
 * one), the band goes by the live the server read.
 *
 * Which greeting, the other way: the band asks the site every ten seconds, and the banner goes by
 * what it heard last, so that a home page left open follows what the admin switches off, removes or
 * changes, not only the greeting the page was drawn with.
 */
export type SeasonalSpot = 'banner' | 'band'

let spot: SeasonalSpot | null = null
// What the band heard: undefined until it has, and once it is gone (the page then goes by what the server read).
let heard: { video: SeasonalVideo | null } | undefined
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The banner says where the greeting plays now: null when nowhere, or when the banner is gone. */
export function placeSeasonal(next: SeasonalSpot | null) {
  if (next === spot) return
  spot = next
  listeners.forEach((listener) => listener())
}

/** Where the banner has put the greeting; null until it has said, and on the server. */
export function useSeasonalSpot(): SeasonalSpot | null {
  return useSyncExternalStore(
    subscribe,
    () => spot,
    () => null,
  )
}

/** The band says which greeting the site answered (null: none); undefined once it no longer asks. */
export function hearSeasonal(video: SeasonalVideo | null | undefined) {
  const next = video === undefined ? undefined : { video }
  if (JSON.stringify(next) === JSON.stringify(heard)) return
  heard = next
  listeners.forEach((listener) => listener())
}

/** The greeting as the band heard it last (null: none); undefined until it has heard, and on the server. */
export function useHeardSeasonal(): SeasonalVideo | null | undefined {
  return useSyncExternalStore(
    subscribe,
    () => heard,
    () => undefined,
  )?.video
}
