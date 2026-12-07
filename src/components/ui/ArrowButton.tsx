import Link from 'next/link'
import type { MouseEventHandler, ReactNode } from 'react'
import { cx } from '@/lib/cx'

export function ArrowIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12h15M13 6l6 6-6 6" />
    </svg>
  )
}

interface ArrowButtonProps {
  children: ReactNode
  href?: string
  variant?: 'light' | 'dark' | 'white'
  className?: string
  /** Render as a non-interactive span, for cards whose whole surface is the link. */
  decorative?: boolean
  type?: 'button' | 'submit'
  onClick?: MouseEventHandler<HTMLButtonElement>
  disabled?: boolean
  /** Open in a new tab. */
  external?: boolean
  prefetch?: boolean
}

/** The site's button: a label and a red arrow box (.btn-arrow in globals.css). */
export function ArrowButton({ children, href, variant = 'light', className, decorative, type = 'button', onClick, disabled, external, prefetch }: ArrowButtonProps) {
  const classes = cx('btn-arrow', `btn-${variant}`, className)
  const inner = (
    <>
      <span>{children}</span>
      <span className="btn-arrow-box">
        <ArrowIcon />
      </span>
    </>
  )
  if (decorative) {
    return (
      <span className={classes} aria-hidden="true">
        {inner}
      </span>
    )
  }
  if (href) {
    if (external || /^(https?:|mailto:|tel:)/.test(href)) {
      return (
        <a href={href} className={classes} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined}>
          {inner}
        </a>
      )
    }
    return (
      <Link href={href} className={classes} prefetch={prefetch}>
        {inner}
      </Link>
    )
  }
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={cx(classes, 'disabled:opacity-60')}>
      {inner}
    </button>
  )
}
