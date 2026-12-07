'use client'

import { AnimatePresence, m } from 'motion/react'
import Image from 'next/image'
import Link from 'next/link'
import { formatDuration } from '@/lib/dates'
import { EASE } from '../motion/ease'
import { usePlayer } from './PlayerProvider'

/** The floating mini player that appears once something is playing. */
export function RadioPlayer() {
  const player = usePlayer()
  const { track, playing, loading, error, volume } = player
  return (
    <>
      <div className="sr-only" aria-live="polite" role="status">
        {track ? (playing ? `Now playing: ${track.title}` : error ? `Could not play ${track.title}` : `Paused: ${track.title}`) : ''}
      </div>
      <AnimatePresence>
        {track && (
          <m.aside
            key="player"
            aria-label="Radio player"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="fixed bottom-4 left-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-[3px] bg-night py-2 pl-2 pr-3 text-white shadow-[0_12px_40px_rgba(0,0,0,0.35)] md:max-w-md"
          >
            <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-[2px] bg-night-raised">
              {track.art?.url ? (
                <Image src={track.art.url} alt="" fill sizes="44px" className="object-cover" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/brand/logo-mark-white.svg" alt="" className="absolute inset-0 m-auto h-5 w-5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                {track.kind === 'live' && <span className="live-dot" aria-hidden="true" />}
                <span className="wave text-rbac-red" data-playing={playing} aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <p className="truncate text-[13px] font-semibold leading-tight">
                  {track.href ? (
                    <Link href={track.href} className="hover:underline">
                      {track.title}
                    </Link>
                  ) : (
                    track.title
                  )}
                </p>
              </div>
              <p className="meta truncate text-night-soft">
                {error ? 'Stream unavailable' : loading && !playing ? 'Buffering…' : track.subtitle}
                {track.kind === 'episode' && player.duration > 0 && ` · ${formatDuration(player.currentTime)} / ${formatDuration(player.duration)}`}
              </p>
            </div>
            <button
              type="button"
              onClick={player.toggle}
              aria-label={playing ? 'Pause' : 'Play'}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-[3px] bg-white text-night transition-colors hover:bg-rbac-red hover:text-white"
            >
              {playing ? (
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="6" y="5" width="4" height="14" fill="currentColor" />
                  <rect x="14" y="5" width="4" height="14" fill="currentColor" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="translate-x-px">
                  <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
                </svg>
              )}
            </button>
            <label className="hidden items-center gap-2 md:flex">
              <span className="sr-only">Volume</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => player.setVolume(Number(e.target.value))}
                className="h-11 w-20 accent-rbac-red"
                aria-label="Volume"
              />
            </label>
            <button type="button" onClick={player.close} aria-label="Close player" className="grid h-11 w-8 shrink-0 place-items-center text-night-soft hover:text-white">
              <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </m.aside>
        )}
      </AnimatePresence>
    </>
  )
}
