import Image from 'next/image'
import Link from 'next/link'
import { Reveal } from '@/components/motion/Reveal'
import { ProgramPlay } from './ProgramPlay'
import type { ProgramSummary } from '@/lib/content/types'
import { scheduleLabel } from './format'

/** A programme in the /shows grid: cover, time slot, title, host and its play control; marked when on air, or when the admin features it. */
export function ShowCard({ program, index, onAir, featured = false }: { program: ProgramSummary; index: number; onAir: boolean; featured?: boolean }) {
  return (
    <Reveal as="li" index={index} className="group relative">
      <Link href={`/shows/${program.slug}`} className="block">
        <div className="media-zoom relative aspect-video overflow-hidden bg-night-raised">
          {program.coverArt?.url && (
            <Image
              src={program.coverArt.url}
              alt={program.coverArt.alt}
              fill
              sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
              className="object-cover"
            />
          )}
          {onAir ? (
            <span className="absolute left-4 top-4 flex items-center gap-2 bg-night/80 px-3 py-1.5">
              <span className="live-dot" style={{ width: 8, height: 8 }} aria-hidden="true" />
              <span className="kicker text-white">On air</span>
            </span>
          ) : (
            featured && (
              <span className="absolute left-4 top-4 bg-night/80 px-3 py-1.5">
                <span className="kicker text-white">Featured</span>
              </span>
            )
          )}
        </div>
        <p className="meta mt-4 text-night-soft">{scheduleLabel(program.schedule) || 'On YouTube'}</p>
        <h2 className="headline mt-1 text-[32px] leading-[1.02]">
          <span className="underline-draw">{program.title}</span>
        </h2>
        {program.host && <p className="mt-1 text-[15px] text-night-soft">with {program.host.name}</p>}
      </Link>
      <div className="mt-4">
        <ProgramPlay size="sm" tone="dark" program={program} onAir={onAir} />
      </div>
    </Reveal>
  )
}
