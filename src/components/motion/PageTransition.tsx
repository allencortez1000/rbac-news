'use client'

import { m } from 'motion/react'
import { usePathname } from 'next/navigation'
import { useRef, type ReactNode } from 'react'
import { EASE } from './ease'

/** Fades each new page in. The first page of a visit renders without the animation. */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '' // null only on a pages/ route (the 500 page), which has none of these
  const isFirstPage = useRef(pathname).current === pathname
  return (
    <m.div key={pathname} initial={!isFirstPage && { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE }}>
      {children}
    </m.div>
  )
}
