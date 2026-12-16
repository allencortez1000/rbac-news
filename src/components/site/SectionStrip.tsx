'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { useLiveNow } from '@/components/live/liveStore'
import { cx } from '@/lib/cx'

export interface StripItem {
  label: string
  href: string
}

/**
 * The sections, one tap away on a phone or tablet: a strip under the masthead that scrolls sideways,
 * the current section marked in red. It is not sticky, so only the 56px bar stays on screen. Live
 * has a red dot only while RBAC is live (livePlatform: the live set in the admin; see useLiveNow).
 */
export function SectionStrip({ items, livePlatform }: { items: StripItem[]; livePlatform: 'facebook' | 'youtube' | null }) {
  const isLive = Boolean(useLiveNow(livePlatform))
  const pathname = usePathname() ?? '' // null only on a pages/ route (the 500 page), which has none of these
  const list = useRef<HTMLUListElement>(null)
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`))

  // Keep the current section in view when the strip is wider than the screen.
  useEffect(() => {
    const current = list.current?.querySelector<HTMLElement>('[aria-current="page"]')
    current?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [pathname])

  return (
    <nav aria-label="Sections" data-surface="night" className="border-t border-night-rule bg-coal lg:hidden">
      <ul ref={list} className="rail flex overflow-x-auto px-2">
        {items.map((item) => {
          const active = isActive(item.href)
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'relative flex h-11 items-center whitespace-nowrap px-3 text-[14.5px] font-medium transition-colors',
                  'after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:bg-rbac-red',
                  active ? 'text-white after:block' : 'text-white/70 after:hidden hover:text-white',
                )}
              >
                {item.href === '/live' && isLive && <span className="live-dot mr-1.5" style={{ width: 6, height: 6 }} aria-hidden="true" />}
                {item.label}
                {item.href === '/live' && isLive && <span className="sr-only"> (on air now)</span>}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
