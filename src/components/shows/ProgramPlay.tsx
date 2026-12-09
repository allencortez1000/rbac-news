import Link from 'next/link'
import { PlayButton } from '@/components/player/PlayButton'
import type { ProgramSummary } from '@/lib/content/types'
import { cx } from '@/lib/cx'
import { liveTrack } from './format'

interface ProgramPlayProps {
  program: ProgramSummary
  onAir: boolean
  size?: 'sm' | 'md' | 'lg'
  tone?: 'light' | 'dark'
  label?: string
  className?: string
}

const SIZES = { lg: 'h-16 w-16', sm: 'h-11 w-11', md: 'h-12 w-12' }

/**
 * The play control for a programme. A programme with an audio stream plays in the site player.
 * RBAC's programmes are broadcast on YouTube instead: the control opens the Live page while the
 * programme is on air, and its episodes otherwise.
 */
export function ProgramPlay({ program, onAir, size = 'md', tone = 'light', label, className }: ProgramPlayProps) {
  if (program.streamUrl) return <PlayButton size={size} tone={tone} track={liveTrack(program, onAir)} label={label} className={className} />
  const href = onAir ? '/live' : `/shows/${program.slug}#episodes`
  return (
    <Link
      href={href}
      aria-label={onAir ? `Watch ${program.title} live` : `Watch ${program.title} episodes`}
      className={cx(
        'inline-grid shrink-0 place-items-center rounded-[3px] bg-rbac-red text-white transition-colors duration-300 ease-editorial',
        tone === 'light' ? 'hover:bg-rbac-red-deep' : 'hover:bg-white hover:text-night',
        SIZES[size],
        className,
      )}
    >
      <svg width={size === 'lg' ? 24 : 18} height={size === 'lg' ? 24 : 18} viewBox="0 0 24 24" aria-hidden="true" className="translate-x-[1px]">
        <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
      </svg>
    </Link>
  )
}
