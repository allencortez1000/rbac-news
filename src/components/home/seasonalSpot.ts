'use client'

import { useSyncExternalStore } from 'react'

/**
 * Where the home page plays the seasonal greeting (the head's review, R7): in the banner while
 * nothing is live, and in the Live band's slot while RBAC is live, since the live then takes the
 * banner. The banner decides, as it is where the live plays and it also finds the lives nobody set
 * in the admin; the band follows. Until the banner has said (on the server, or on a page without
 * one), the band goes by the live the server read.
 */
export type SeasonalSpot = 'banner' | 'band'

let spot: SeasonalSpot | null = null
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
