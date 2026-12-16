'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cx } from '@/lib/cx'

const LINKS = [
  { href: '/admin', label: 'Stories', current: (path: string) => path === '/admin' || path.startsWith('/admin/stories') },
  { href: '/admin/shows', label: 'Shows', current: (path: string) => path.startsWith('/admin/shows') },
  { href: '/admin/live', label: 'Live', current: (path: string) => path.startsWith('/admin/live') },
  { href: '/admin/seasonal', label: 'Seasonal video', current: (path: string) => path.startsWith('/admin/seasonal') },
  { href: '/admin/ads', label: 'Advertisers', current: (path: string) => path.startsWith('/admin/ads') },
]

/** The admin's tabs. Where they do not fit on one line (a phone), they go on to a second one. */
export function AdminNav({ className }: { className?: string }) {
  const path = usePathname() ?? '' // null only on a pages/ route (the 500 page), which has none of these
  return (
    <nav aria-label="Admin" className={cx('flex flex-wrap items-center gap-1', className)}>
      {LINKS.map((link) => {
        const current = link.current(path)
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={current ? 'page' : undefined}
            className={cx(
              'whitespace-nowrap rounded-[2px] px-3 py-2 text-[15px] transition-colors',
              current ? 'bg-night-raised text-white' : 'text-night-soft hover:text-white',
            )}
          >
            {link.label}
          </Link>
        )
      })}
    </nav>
  )
}
