import Image from 'next/image'
import Link from 'next/link'
import { ProgramPlay } from './ProgramPlay'
import { cx } from '@/lib/cx'
import { formatClock } from '@/lib/dates'
import { DAY_LABELS } from '@/lib/sections'
import type { NextSlot, OnAirSlot } from '@/lib/content/types'

export interface OnAirWidgetProps {
  /** The program playing now (getOnAir().onAir). */
  onAir: OnAirSlot | null
  /** Shown instead when nothing is on air (getOnAir().next). */
  next?: NextSlot | null
  /** Smaller title, for sidebars. */
  compact?: boolean
  className?: string
}

/** The programme on air now (or next), with its play control. */
export function OnAirWidget({ onAir, next, compact, className }: OnAirWidgetProps) {
  const current = onAir ?? next ?? null
  if (!current) return null
  const { program, slot } = current
  const href = `/shows/${program.slug}`
  return (
    <div className={cx('border-l-[6px] border-rbac-red bg-night p-5 text-white', className)} data-surface="night">
      <p className="kicker flex items-center gap-2.5 text-night-soft">
        {onAir ? (
          <>
            <span className="live-dot" style={{ width: 8, height: 8 }} aria-hidden="true" />
            {' On air now'}
          </>
        ) : (
          <span className="marker">Up next</span>
        )}
      </p>
      <div className="mt-4 flex items-center gap-4">
        <div className="relative h-16 w-16 shrink-0 overflow-hidden bg-night-raised">
          {program.coverArt?.url && <Image src={program.coverArt.url} alt="" fill sizes="64px" className="object-cover" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className={cx('headline', compact ? 'text-[22px]' : 'text-[26px]', 'leading-tight')}>
            <Link href={href} className="underline-draw">
              {program.title}
            </Link>
          </p>
          <p className="meta mt-1 text-night-soft">
            {program.host && <>{program.host.name} · </>}
            {DAY_LABELS[slot.day].slice(0, 3)} {formatClock(slot.start)}–{formatClock(slot.end)}
          </p>
        </div>
        <ProgramPlay size="sm" tone="dark" program={program} onAir={Boolean(onAir)} />
      </div>
    </div>
  )
}
