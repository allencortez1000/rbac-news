'use client'

import type Fuse from 'fuse.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { SECTIONS, type Section } from '@/lib/sections'
import type { SearchEntry } from '@/lib/content/types'

// Shared across overlay openings and the /search page: the index loads once per visit.
let cachedIndex: SearchEntry[] | null = null
let FuseClass: typeof Fuse | null = null

const FUSE_OPTIONS = {
  keys: [
    { name: 'title', weight: 3 },
    { name: 'dek', weight: 1.5 },
    { name: 'tags', weight: 1 },
    { name: 'kicker', weight: 1 },
    { name: 'author', weight: 0.5 },
  ],
  threshold: 0.38,
  ignoreLocation: true,
  minMatchCharLength: 2,
}

/** Loads /search-index.json and Fuse.js the first time `enabled` is true. */
export function useSearchIndex(enabled: boolean) {
  const [index, setIndex] = useState<SearchEntry[] | null>(cachedIndex)
  const [ready, setReady] = useState(Boolean(cachedIndex && FuseClass))
  const fuse = useRef<Fuse<SearchEntry> | null>(null)

  useEffect(() => {
    if (!enabled || ready) return
    let cancelled = false
    ;(async () => {
      const [mod, data] = await Promise.all([
        FuseClass ? Promise.resolve({ default: FuseClass }) : import('fuse.js'),
        cachedIndex ? Promise.resolve(cachedIndex) : fetch('/search-index.json').then((r) => r.json() as Promise<SearchEntry[]>),
      ])
      if (cancelled) return
      FuseClass = mod.default
      cachedIndex = data
      fuse.current = new FuseClass(data, FUSE_OPTIONS)
      setIndex(data)
      setReady(true)
    })()
    return () => {
      cancelled = true
    }
  }, [enabled, ready])

  useEffect(() => {
    if (ready && !fuse.current && FuseClass && cachedIndex) {
      fuse.current = new FuseClass(cachedIndex, { keys: ['title', 'dek', 'tags', 'kicker'], threshold: 0.38, ignoreLocation: true })
    }
  }, [ready])

  const search = useMemo(
    () =>
      (query: string, limit = 12): SearchEntry[] => {
        const q = query.trim()
        if (!index) return []
        if (!q) return index.slice(0, 6)
        if (fuse.current) return fuse.current.search(q, { limit }).map((r) => r.item)
        return index.filter((e) => e.title.toLowerCase().includes(q.toLowerCase())).slice(0, limit)
      },
    [index],
  )

  return { ready, search }
}

/** Results grouped by section, in section order, empty groups dropped. */
export function groupBySection(results: SearchEntry[]): { section: Section; items: SearchEntry[] }[] {
  return SECTIONS.map((section) => ({ section, items: results.filter((r) => r.section === section) })).filter((g) => g.items.length)
}
