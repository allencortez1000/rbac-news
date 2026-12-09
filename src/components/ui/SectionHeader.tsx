import type { ElementType, ReactNode } from 'react'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { cx } from '@/lib/cx'

export interface SectionHeaderProps {
  title: ReactNode
  /** Adds a "See all" button (label from `moreLabel`) linking here. */
  href?: string
  /** Meta text next to the button, e.g. "10 stories". */
  count?: ReactNode
  /** Kicker number: "03" renders "// 03". */
  number?: string
  /** Kicker label, preferred over `number`: "RBAC News" renders "// RBAC News". */
  label?: string
  /** Lead paragraph in the right-hand column. */
  intro?: ReactNode
  size?: 'xl' | 'xl-long' | 'lg' | 'md'
  /** "dark" on night surfaces. */
  tone?: 'light' | 'dark'
  className?: string
  /** Heading element for the title. */
  as?: ElementType
  moreLabel?: string
  id?: string
}

const TITLE_SIZES = {
  xl: 'text-[64px] leading-[0.9] md:text-[128px] lg:text-[160px]',
  /** xl for a long word ("Entertainment."), which would run into the intro at 160px. */
  'xl-long': 'text-[44px] leading-[0.9] sm:text-[64px] md:text-[96px] lg:text-[120px]',
  lg: 'text-[44px] leading-[0.95] md:text-[72px] lg:text-[88px]',
  md: 'text-[34px] leading-[0.98] md:text-[48px]',
}

/** A band or page title: kicker and headline on the left, intro, button and count on the right. */
export function SectionHeader({
  title,
  href,
  count,
  number,
  label,
  intro,
  size = 'lg',
  tone = 'light',
  className,
  as: Heading = 'h2',
  moreLabel = 'See all',
  id,
}: SectionHeaderProps) {
  const dark = tone === 'dark'
  const kicker = label ?? (number || null)
  return (
    <div className={cx('grid grid-cols-1 items-end gap-x-6 gap-y-6 lg:grid-cols-12', className)}>
      <div className="lg:col-span-7">
        {kicker && <p className={cx('kicker mb-4', dark ? 'text-night-soft' : 'text-ink-soft')}>{`// ${kicker}`}</p>}
        <Heading id={id} className={cx('headline -ml-[0.03em]', TITLE_SIZES[size], dark ? 'text-white' : 'text-ink')}>
          {title}
        </Heading>
      </div>
      {(intro || href || count) && (
        <div className="lg:col-span-4 lg:col-start-9">
          {intro && <p className={cx('lead-text max-w-md', dark ? 'text-night-soft' : 'text-ink-soft')}>{intro}</p>}
          {(href || count) && (
            <div className={cx('flex flex-wrap items-center gap-4', intro ? 'mt-5' : undefined)}>
              {href && (
                <ArrowButton href={href} variant={dark ? 'light' : 'dark'}>
                  {moreLabel}
                </ArrowButton>
              )}
              {count && <span className={cx('meta', dark ? 'text-night-soft' : 'text-ink-soft')}>{count}</span>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
