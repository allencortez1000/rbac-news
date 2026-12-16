'use client'

import { useRef, useState } from 'react'
import { Pager, scrollToList } from '@/components/ui/Pager'
import { LiteYouTube } from '@/components/article/LiteYouTube'
import { PlayButton } from '@/components/player/PlayButton'
import { usePlayer } from '@/components/player/PlayerProvider'
import type { Program } from '@/lib/content/types'
import { formatDate, formatDuration } from '@/lib/dates'

/** Episodes on one page of the list; older ones are on the next pages. */
const PER_PAGE = 10

/** A programme's episodes, newest first, ten to a page. Audio plays in the site player; YouTube episodes play in place. */
export function EpisodeList({ program }: { program: Program }) {
  const player = usePlayer()
  const audios = useRef<Record<string, HTMLAudioElement | null>>({})
  const [page, setPage] = useState(1)
  const top = useRef<HTMLDivElement>(null)
  const pages = Math.ceil(program.episodes.length / PER_PAGE)
  const shown = program.episodes.slice((page - 1) * PER_PAGE, page * PER_PAGE)

  if (!program.episodes.length) return <p className="text-ink-soft">No episodes published yet.</p>

  // The native controls are a fallback for people who reach for them: pressing play there
  // stops the element and hands the episode to the site player instead.
  const playInSitePlayer = (key: string, title: string, src: string) => {
    const audio = audios.current[key]
    if (audio && !audio.paused) audio.pause()
    player.play({ id: `episode:${program.slug}:${key}`, title, subtitle: program.title, art: program.coverArt, src, kind: 'episode', href: `/shows/${program.slug}` })
  }

  return (
    <div ref={top}>
      <ol className="divide-y divide-rule border-t border-rule">
        {shown.map((episode) =>
          episode.videoId ? (
            <li key={episode._key} className="grid grid-cols-1 items-start gap-4 py-5 sm:grid-cols-[280px_1fr]">
              <LiteYouTube videoId={episode.videoId} title={episode.title} />
              <div className="min-w-0">
                <p className="meta text-ink-soft">
                  {formatDate(episode.date)}
                  {episode.duration ? ` · ${Math.max(1, Math.round(episode.duration / 60))} min` : ''}
                </p>
                <h3 className="headline mt-1 text-[24px] leading-tight text-ink">{episode.title}</h3>
                <a
                  href={`https://www.youtube.com/watch?v=${episode.videoId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="meta mt-3 inline-flex min-h-11 items-center text-ink-soft underline underline-offset-4 hover:text-ink"
                >
                  Watch on YouTube
                </a>
              </div>
            </li>
          ) : (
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
          ),
        )}
      </ol>
      <Pager
        page={page}
        pages={pages}
        onPage={(n) => {
          setPage(n)
          scrollToList(top.current)
        }}
        label="Pages of episodes"
        className="mt-10"
      />
    </div>
  )
}
