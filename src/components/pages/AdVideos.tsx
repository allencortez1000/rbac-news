'use client'

import { useRef, type SyntheticEvent } from 'react'
import { Reveal } from '@/components/motion/Reveal'
import type { AdVideo } from '@/lib/content/types'

/**
 * The advertisers' videos on the Advertise page, uploaded in the admin. Each loads only its first
 * frame until it is played, and starting one pauses any other that is playing.
 */
export function AdVideos({ ads }: { ads: AdVideo[] }) {
  const list = useRef<HTMLOListElement>(null)
  const onPlay = (event: SyntheticEvent<HTMLOListElement>) => {
    const playing = event.target
    list.current?.querySelectorAll('video').forEach((video) => {
      if (video !== playing && !video.paused) video.pause()
    })
  }
  return (
    <ol ref={list} onPlayCapture={onPlay} className="mt-12 grid grid-cols-1 gap-x-6 gap-y-12 md:mt-16 md:grid-cols-2 lg:grid-cols-3">
      {ads.map((ad, index) => (
        <Reveal key={ad.id} as="li" index={index % 3}>
          <figure>
            {/* A video without a picture shows its first frame (#t=0.1 makes phones show it too). */}
            <video
              src={ad.poster ? ad.video : `${ad.video}#t=0.1`}
              poster={ad.poster ?? undefined}
              controls
              preload="metadata"
              playsInline
              aria-label={`${ad.advertiser}: ${ad.title}`}
              className="aspect-video w-full rounded-[2px] bg-black object-contain"
            />
            <figcaption className="mt-4">
              <span className="kicker block text-ink-soft">{ad.advertiser}</span>
              {ad.title !== ad.advertiser && <span className="mt-1.5 block text-[20px] font-medium leading-tight tracking-[-0.02em] text-ink">{ad.title}</span>}
              {ad.description && <span className="dek mt-2 block">{ad.description}</span>}
            </figcaption>
          </figure>
        </Reveal>
      ))}
    </ol>
  )
}
