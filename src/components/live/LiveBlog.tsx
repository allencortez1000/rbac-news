'use client'

import { useEffect, useState } from 'react'
import { PortableBody } from '@/components/article/PortableBody'
import { Timestamp } from '@/components/ui/Timestamp'
import type { LiveUpdate } from '@/lib/content/types'
import { formatTime } from '@/lib/dates'
import { currentTime } from '@/lib/now'

/** Pinned updates first, then newest first. */
function sortUpdates(updates: LiveUpdate[]): LiveUpdate[] {
  return [...updates].sort((a, b) => (!!a.pinned !== !!b.pinned ? (a.pinned ? -1 : 1) : a.time < b.time ? 1 : -1))
}

interface LiveBlogProps {
  slug: string
  /** The updates rendered on the server; the list refreshes from /api/liveblog/[slug]. */
  initial: LiveUpdate[]
  /** Milliseconds between refreshes. */
  interval?: number
  tone?: 'light' | 'dark'
}

/** The running list of a live story's updates, refreshed every minute. */
export function LiveBlog({ slug, initial, interval = 60000, tone = 'light' }: LiveBlogProps) {
  const dark = tone === 'dark'
  const [updates, setUpdates] = useState(() => sortUpdates(initial))
  const [checkedAt, setCheckedAt] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const refresh = async () => {
      try {
        const response = await fetch(`/api/liveblog/${slug}`, { cache: 'no-store' })
        if (!response.ok || !active) return
        const data: { updates?: LiveUpdate[] } = await response.json()
        setUpdates(sortUpdates(data.updates ?? []))
        setCheckedAt(currentTime().toISOString())
      } catch {
        // Offline or the server is busy: keep the updates on screen and try again next time.
      }
    }
    const id = window.setInterval(refresh, interval)
    return () => {
      active = false
      window.clearInterval(id)
    }
  }, [slug, interval])

  return (
    <section aria-label="Live updates" className={dark ? 'mt-10 border-t border-night-rule' : 'mt-10 border-t border-rule'}>
      <div className="flex items-center justify-between py-4">
        <p className={dark ? 'kicker flex items-center gap-2 text-white' : 'kicker flex items-center gap-2 text-rbac-red-deep'}>
          <span className="live-dot" style={{ width: 8, height: 8 }} aria-hidden="true" />
          {' Live updates'}
        </p>
        <p className={dark ? 'meta text-night-soft' : 'meta text-ink-soft'} aria-live="off">
          {checkedAt ? `Checked ${formatTime(checkedAt)}` : 'Refreshes every minute'}
        </p>
      </div>
      <ol aria-live="polite" aria-relevant="additions" className={dark ? 'divide-y divide-night-rule' : 'divide-y divide-rule'}>
        {updates.map((update) => (
          <li key={update._key} className="grid grid-cols-1 gap-2 py-6 md:grid-cols-[120px_1fr] md:gap-6">
            <div>
              <p className={dark ? 'mono text-[13px] text-white' : 'mono text-[13px] text-ink'}>{formatTime(update.time)}</p>
              <Timestamp iso={update.time} className={dark ? 'meta block text-night-soft' : 'meta block text-ink-soft'} />
              {update.pinned && (
                <span
                  className={
                    dark
                      ? 'kicker mt-2 inline-block border border-white px-1.5 py-0.5 text-[10px] text-white'
                      : 'kicker mt-2 inline-block border border-rbac-red px-1.5 py-0.5 text-[10px] text-rbac-red-deep'
                  }
                >
                  Pinned
                </span>
              )}
            </div>
            <div>
              {update.title && (
                <h3 className={dark ? 'headline mb-2 text-[24px] leading-tight text-white' : 'headline mb-2 text-[24px] leading-tight text-ink'}>{update.title}</h3>
              )}
              <PortableBody
                value={update.body}
                className="[&_p:first-of-type::first-letter]:float-none [&_p:first-of-type::first-letter]:text-[inherit] [&_p:first-of-type::first-letter]:font-[inherit]"
              />
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
