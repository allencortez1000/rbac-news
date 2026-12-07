'use client'

import { useEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from 'react'

interface RevealProps {
  children: ReactNode
  /** Position in a list; staggers the reveal by 60 ms per step, up to 8 steps. */
  index?: number
  className?: string
  as?: ElementType
  disabled?: boolean
}

/** Fades and lifts its content in when it scrolls into view (see [data-reveal] in globals.css). */
export function Reveal({ children, index = 0, className, as: Tag = 'div', disabled }: RevealProps) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || disabled) return
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !('IntersectionObserver' in window) ||
      el.getBoundingClientRect().top < window.innerHeight * 0.95
    ) {
      el.dataset.reveal = 'in'
      return
    }
    el.dataset.reveal = 'out'
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.dataset.reveal = 'in'
            observer.disconnect()
          }
        }
      },
      { threshold: 0.2, rootMargin: '0px 0px -5% 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [disabled])
  return (
    <Tag
      ref={ref}
      className={className}
      data-reveal={disabled ? undefined : ''}
      style={disabled ? undefined : ({ '--reveal-delay': `${60 * Math.min(index, 8)}ms` } as CSSProperties)}
    >
      {children}
    </Tag>
  )
}
