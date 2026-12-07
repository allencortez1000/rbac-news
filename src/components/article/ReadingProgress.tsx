'use client'

import { useEffect, useRef } from 'react'

/**
 * A thin red bar under the header that fills as the reader works through the target element
 * (the whole page if it is missing). It is full once the end of the target is 60 % up the screen.
 */
export function ReadingProgress({ targetId = 'article-body' }: { targetId?: string }) {
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const target = document.getElementById(targetId)
    let queued = false
    const update = () => {
      if (!bar.current) return
      const rect = target?.getBoundingClientRect()
      let progress = 0
      if (rect && target) {
        const distance = target.offsetHeight - 0.6 * window.innerHeight
        progress = Math.min(1, Math.max(0, -rect.top / Math.max(1, distance)))
      } else {
        const root = document.documentElement
        progress = root.scrollTop / Math.max(1, root.scrollHeight - root.clientHeight)
      }
      bar.current.style.transform = `scaleX(${progress})`
      queued = false
    }
    const schedule = () => {
      if (queued) return
      queued = true
      window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [targetId])

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 z-40 h-0.5" style={{ top: 'var(--header-h)' }}>
      <div ref={bar} className="h-full w-full origin-left bg-rbac-red" style={{ transform: 'scaleX(0)' }} />
    </div>
  )
}
