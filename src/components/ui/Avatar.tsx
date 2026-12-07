import Image from 'next/image'
import { cx } from '@/lib/cx'
import type { AuthorSummary } from '@/lib/content/types'

export interface AvatarProps {
  person: Pick<AuthorSummary, 'name' | 'initials' | 'avatar'>
  /** Square size in pixels. */
  size?: number
  className?: string
}

/** A person's photo, or their initials on a square when there is none. Decorative: the name is always written next to it. */
export function Avatar({ person, size = 48, className }: AvatarProps) {
  const classes = cx('inline-grid shrink-0 place-items-center rounded-none bg-rule font-sans font-semibold text-ink', className)
  if (person.avatar?.url) {
    return (
      <span aria-hidden="true" className={cx('relative overflow-hidden', classes)} style={{ width: size, height: size }}>
        <Image src={person.avatar.url} alt="" fill sizes={`${size}px`} className="object-cover" />
      </span>
    )
  }
  return (
    <span aria-hidden="true" className={classes} style={{ width: size, height: size, fontSize: Math.round(size * 0.36), letterSpacing: '0.02em' }}>
      {person.initials}
    </span>
  )
}
