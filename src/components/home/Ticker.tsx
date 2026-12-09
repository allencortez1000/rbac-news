'use client'

import { useEffect, useState } from 'react'
import { cx } from '@/lib/cx'

const ICONS: Record<string, string> = { BREAKING: '🔴', 'BREAKING NEWS': '⚠️', ALERT: '🚨' }

/**
 * The breaking-news ticker of the official site's home banner: a red box whose label changes
 * every three seconds (BREAKING, BREAKING NEWS, ALERT) and the items scrolling beside it. It pauses
 * under the pointer or focus, and stands still for visitors who ask for less motion.
 */
export function Ticker({ labels, items, className }: { labels: string[]; items: string[]; className?: string }) {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (labels.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => setIndex((i) => (i + 1) % labels.length), 3000)
    return () => window.clearInterval(id)
  }, [labels.length])
  if (!items.length) return null
  const label = labels[index] ?? 'BREAKING'
  const alert = label === 'ALERT'
  return (
    <div className={cx('ticker marquee-host', className)} role="region" aria-label="Breaking news">
      <div className="ticker-left">
        <p key={label} className={cx('ticker-label', alert && 'is-alert')}>
          <span aria-hidden="true">{ICONS[label] ?? '🔴'} </span>
          {label}
        </p>
      </div>
      <div className="ticker-window">
        <ul className="sr-only">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className={cx('ticker-track', alert && 'is-fast')} aria-hidden="true">
          {[...items, ...items].map((item, i) => (
            <span key={i} className="ticker-item">
              📰 {item}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
