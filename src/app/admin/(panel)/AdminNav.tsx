'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cx } from '@/lib/cx'

const LINKS = [
  { href: '/admin', label: 'Stories', current: (path: string) => path === '/admin' || path.startsWith('/admin/stories') },
  { href: '/admin/shows', label: 'Shows', current: (path: string) => path.startsWith('/admin/shows') },
  { href: '/admin/live', label: 'Live', current: (path: string) => path.startsWith('/admin/live') },
  { href: '/admin/ads', label: 'Advertisers', current: (path: string) => path.startsWith('/admin/ads') },
]

export function AdminNav() {
  const path = usePathname()
  return (
    <nav aria-label="Admin" className="flex items-center gap-1">
      {LINKS.map((link) => {
        const current = link.current(path)
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={current ? 'page' : undefined}
            className={cx(
              'rounded-[2px] px-3 py-2 text-[15px] transition-colors',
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
