'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'

const SearchOverlay = dynamic(() => import('./SearchOverlay').then((m) => m.SearchOverlay), { ssr: false })

/** Loads the search overlay when the browser is idle, or at once when search is opened. */
export function SearchOverlayLazy() {
  const [stage, setStage] = useState<'idle' | 'mount' | 'open'>('idle')
  useEffect(() => {
    if (stage !== 'idle') return
    const open = () => setStage('open')
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        open()
      }
    }
    window.addEventListener('rbac:search', open)
    document.addEventListener('keydown', onKey)
    const mount = () => setStage((s) => (s === 'idle' ? 'mount' : s))
    const w = window as Window & { requestIdleCallback?: typeof requestIdleCallback; cancelIdleCallback?: typeof cancelIdleCallback }
    const handle = w.requestIdleCallback ? w.requestIdleCallback(mount, { timeout: 3000 }) : window.setTimeout(mount, 1500)
    return () => {
      window.removeEventListener('rbac:search', open)
      document.removeEventListener('keydown', onKey)
      if (w.cancelIdleCallback) w.cancelIdleCallback(handle)
      else window.clearTimeout(handle)
    }
  }, [stage])
  if (stage === 'idle') return null
  return <SearchOverlay initialOpen={stage === 'open'} />
}
