'use client'

import { useEffect } from 'react'
import { PRELOADED_KEY } from './preloader-script'

export function Preloader() {
  useEffect(() => {
    const root = document.documentElement
    if (!root.classList.contains('preloading')) return
    const elapsed = performance.now()
    const fadeOut = window.setTimeout(() => root.classList.add('preloader-out'), Math.max(0, 850 - elapsed))
    const done = window.setTimeout(() => {
      root.classList.remove('preloading', 'preloader-out')
      try {
        sessionStorage.setItem(PRELOADED_KEY, '1')
      } catch {
        // Without sessionStorage the preloader simply shows on every first load.
      }
    }, Math.max(0, 1200 - elapsed))
    return () => {
      window.clearTimeout(fadeOut)
      window.clearTimeout(done)
    }
  }, [])
  return (
    <div id="preloader" aria-hidden="true" className="fixed inset-0 z-[100] place-items-center bg-night">
      <svg className="chevron-draw w-14 md:w-16" viewBox="14 83 578 610" fill="none">
        <path d="M70 180 L250 388 L70 596" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M230 180 L410 388 L230 596" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M390 180 L570 388 L390 596" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  )
}
