'use client'

import { useRef } from 'react'
import { PlayButton } from '@/components/player/PlayButton'
import { usePlayer } from '@/components/player/PlayerProvider'
import type { Program } from '@/lib/content/types'
import { formatDate, formatDuration } from '@/lib/dates'

/** A program's episodes, newest first. Every episode plays in the site player. */
export function EpisodeList({ program }: { program: Program }) {
  const player = usePlayer()
  const audios = useRef<Record<string, HTMLAudioElement | null>>({})

  if (!program.episodes.length) return <p className="text-ink-soft">No episodes published yet.</p>

  // The native controls are a fallback for people who reach for them: pressing play there
  // stops the element and hands the episode to the site player instead.
  const playInSitePlayer = (key: string, title: string, src: string) => {
    const audio = audios.current[key]
    if (audio && !audio.paused) audio.pause()
    player.play({ id: `episode:${program.slug}:${key}`, title, subtitle: program.title, art: program.coverArt, src, kind: 'episode', href: `/shows/${program.slug}` })
  }

  return (
    <ol className="divide-y divide-rule border-t border-rule">
      {program.episodes.map((episode) => (
        <li key={episode._key} className="grid grid-cols-[48px_1fr] items-start gap-4 py-5 md:grid-cols-[48px_1fr_auto]">
          <PlayButton
            size="sm"
            track={{
              id: `episode:${program.slug}:${episode._key}`,
              title: episode.title,
              subtitle: program.title,
              art: program.coverArt,
              src: episode.audioUrl ?? '',
              kind: 'episode',
              href: `/shows/${program.slug}`,
            }}
          />
          <div className="min-w-0">
            <p className="meta text-ink-soft">
              {formatDate(episode.date)} · {formatDuration(episode.duration ?? 0)}
            </p>
            <h3 className="headline mt-1 text-[24px] leading-tight text-ink">{episode.title}</h3>
            {episode.description && <p className="mt-1 text-[15px] text-ink-soft">{episode.description}</p>}
            <audio
              ref={(element) => {
                audios.current[episode._key] = element
              }}
              controls
              preload="none"
              src={episode.audioUrl ?? undefined}
              aria-label={`${episode.title} (plays in the site player)`}
              className="mt-3 w-full max-w-md"
              onPlay={() => playInSitePlayer(episode._key, episode.title, episode.audioUrl ?? '')}
            />
          </div>
        </li>
      ))}
    </ol>
  )
}
