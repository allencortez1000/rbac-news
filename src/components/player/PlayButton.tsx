'use client'

import { cx } from '@/lib/cx'
import { usePlayer, type Track } from './PlayerProvider'

interface PlayButtonProps {
  track: Track
  /** Spoken label; defaults to the track title. */
  label?: string
  className?: string
  size?: 'sm' | 'md' | 'lg'
  /** "light" for paper backgrounds, "dark" for night ones. */
  tone?: 'light' | 'dark'
}

export function PlayButton({ track, label, className, size = 'md', tone = 'light' }: PlayButtonProps) {
  const player = usePlayer()
  const current = player.isCurrent(track.id)
  const playing = current && player.playing
  const name = label ?? track.title
  return (
    <button
      type="button"
      onClick={() => (current ? player.toggle() : player.play(track))}
      aria-label={playing ? `Pause ${name}` : `Play ${name}`}
      aria-pressed={playing}
      className={cx(
        'inline-grid shrink-0 place-items-center rounded-[3px] transition-colors duration-300 ease-editorial',
        size === 'lg' ? 'h-16 w-16' : size === 'sm' ? 'h-11 w-11' : 'h-12 w-12',
        tone === 'light' ? 'bg-rbac-red text-white hover:bg-rbac-red-deep' : 'bg-rbac-red text-white hover:bg-white hover:text-night',
        className,
      )}
    >
      {playing ? (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="6" y="5" width="4" height="14" fill="currentColor" />
          <rect x="14" y="5" width="4" height="14" fill="currentColor" />
        </svg>
      ) : current && player.loading ? (
        <span className="wave text-current" data-playing="true" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="translate-x-px">
          <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
        </svg>
      )}
    </button>
  )
}
