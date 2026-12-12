'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { cx } from '@/lib/cx'
import type { TickerStories } from './todayPicks'

const ICONS: Record<string, string> = { BREAKING: '🔴', 'BREAKING NEWS': '⚠️', ALERT: '🚨' }

/**
 * The news ticker of the official site's home banner: a box whose label changes every three
 * seconds (BREAKING, BREAKING NEWS, ALERT) and the stories scrolling beside it, each a link to the
 * story. With no story marked Breaking it lists the newest under a calm white LATEST (see
 * selectTicker). It pauses under the pointer or focus. For visitors who ask for less motion it
 * stands still: one row, each story once, to scroll by hand.
 */
export function Ticker({ ticker, className }: { ticker: TickerStories; className?: string }) {
  const { kind, labels, items } = ticker
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (labels.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => setIndex((i) => (i + 1) % labels.length), 3000)
    return () => window.clearInterval(id)
  }, [labels.length])
  if (!items.length) return null
  const label = labels[index] ?? labels[0]
  const alert = label === 'ALERT'
  const icon = kind === 'breaking' ? (ICONS[label] ?? '🔴') : null
  return (
    <div className={cx('ticker marquee-host', className)} role="region" aria-label={kind === 'breaking' ? 'Breaking news' : 'Latest news'}>
      <div className="ticker-left">
        <p key={label} className={cx('ticker-label', alert && 'is-alert', kind === 'latest' && 'is-latest')}>
          {icon && <span aria-hidden="true">{icon} </span>}
          {label}
        </p>
      </div>
      <div className="ticker-window">
        <ul className={cx('ticker-track', alert && 'is-fast')}>
          {/* Twice, so the loop has no seam. The copy is for the eye alone (no tab stop, not read
              out) and is hidden when the ticker stands still. */}
          {[...items, ...items].map((item, i) => {
            const copy = i >= items.length
            return (
              <li key={i} className={cx('ticker-entry', copy && 'is-copy')} aria-hidden={copy || undefined}>
                <Link href={item.href} tabIndex={copy ? -1 : undefined} className="ticker-item">
                  <span aria-hidden="true">📰 </span>
                  {item.title}
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
