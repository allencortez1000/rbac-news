import Image from 'next/image'
import Link from 'next/link'
import { PlayButton } from '@/components/player/PlayButton'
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

/** The RBAC Radio program on air now, with a play button for the stream. */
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
        <PlayButton
          size="sm"
          tone="dark"
          track={{
            id: `live:${program.slug}`,
            title: program.title,
            subtitle: onAir ? 'Live on RBAC Radio' : 'Latest from RBAC Radio',
            art: program.coverArt,
            src: program.streamUrl,
            kind: 'live',
            href,
          }}
        />
      </div>
    </div>
  )
}
