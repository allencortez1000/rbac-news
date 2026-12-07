'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { ArticleSummary } from '@/lib/content/types'

/** The red scrolling bar above the header while a story is marked breaking. Dismissal lasts the visit. */
export function BreakingStrip({ article }: { article: ArticleSummary | null }) {
  const storageKey = article ? `rbac:breaking-dismissed:${article._id}` : ''
  const [dismissed, setDismissed] = useState(false)
  useEffect(() => {
    if (!storageKey) return
    try {
      if (sessionStorage.getItem(storageKey)) setDismissed(true)
    } catch {
      // Ignore: the bar just shows again.
    }
  }, [storageKey])
  if (!article || dismissed) return null
  const href = `/${article.section}/${article.slug}`
  const text = `Breaking — ${article.title}`
  return (
    <div data-surface="red" className="marquee-host relative z-50 flex items-stretch bg-rbac-red text-white" role="region" aria-label="Breaking news">
      <Link href={href} className="mono flex min-h-11 min-w-0 flex-1 items-center overflow-hidden text-[13px] font-medium uppercase tracking-[0.04em]">
        <span className="sr-only">{text}</span>
        <span className="marquee" aria-hidden="true">
          {[0, 1].map((i) => (
            <span key={i} className="flex items-center whitespace-nowrap pr-16">
              <span className="mx-4 inline-block h-2 w-2 bg-white" />
              {text}
              <span className="mx-4 inline-block h-2 w-2 bg-white" />
              Read the latest
            </span>
          ))}
        </span>
      </Link>
      <button
        type="button"
        onClick={() => {
          setDismissed(true)
          try {
            sessionStorage.setItem(storageKey, '1')
          } catch {
            // Ignore.
          }
        }}
        aria-label="Dismiss breaking news bar"
        className="grid w-11 shrink-0 place-items-center border-l border-white/30 hover:bg-rbac-red-deep"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )
}
