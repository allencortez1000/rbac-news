import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Avatar } from '@/components/ui/Avatar'
import { JsonLd } from '@/components/site/StructuredData'
import { breadcrumbJsonLd, croppedImageUrl, pageMetadata } from '@/lib/seo'
import { ProgramPlay } from '@/components/shows/ProgramPlay'
import { EpisodeList } from '@/components/shows/EpisodeList'
import { dayRange, mainSlot } from '@/components/shows/format'
import { RadioSeriesJsonLd } from '@/components/shows/RadioSeriesJsonLd'
import { getOnAir, getProgram, getPrograms } from '@/lib/content'
import { formatClock } from '@/lib/dates'

interface ShowPageProps {
  params: Promise<{ slug: string }>
}

export async function generateStaticParams() {
  return (await getPrograms()).map((program) => ({ slug: program.slug }))
}

export async function generateMetadata({ params }: ShowPageProps): Promise<Metadata> {
  const program = await getProgram((await params).slug)
  if (!program) return {}
  return pageMetadata({
    title: `${program.title} · RBAC News`,
    description: program.description,
    path: `/shows/${program.slug}`,
    image: program.coverArt?.url ? croppedImageUrl(program.coverArt.url, 1200, 675) : undefined,
  })
}

export default async function ShowPage({ params }: ShowPageProps) {
  const [program, { onAir }] = await Promise.all([getProgram((await params).slug), getOnAir()])
  if (!program) notFound()
  const live = onAir?.program.slug === program.slug
  const slot = mainSlot(program.schedule)
  return (
    <>
      <div className="bg-night text-white" data-surface="night">
        <div className="site-container py-10 md:py-14">
          <p className="kicker text-night-soft">
            <Link href="/shows" className="hover:text-white">
              Shows
            </Link>{' '}
            / RBAC News
          </p>
          <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-12 md:gap-6">
            <div className="relative aspect-video self-start overflow-hidden bg-night-raised md:col-span-5">
              {program.coverArt?.url && (
                <Image src={program.coverArt.url} alt={program.coverArt.alt} fill priority sizes="(min-width: 768px) 400px, 100vw" className="object-cover" />
              )}
            </div>
            <div className="md:col-span-7 md:pl-6">
              {live && (
                <p className="kicker flex items-center gap-2 text-white">
                  <span className="live-dot" style={{ width: 8, height: 8 }} aria-hidden="true" /> On air now
                </p>
              )}
              <h1 className="headline mt-2 text-[44px] leading-[0.95] md:text-[72px]">{program.title}</h1>
              <p className="mt-5 max-w-xl text-[17px] text-white/85">{program.description}</p>
              {program.host && (
                <div className="mt-6 flex items-center gap-3">
                  <Avatar person={program.host} size={40} className="!bg-night-raised !text-white" />
                  <p className="text-[15px]">
                    Hosted by{' '}
                    {program.host.slug ? (
                      <Link href={`/author/${program.host.slug}`} className="underline-draw font-medium">
                        {program.host.name}
                      </Link>
                    ) : (
                      <span className="font-medium">{program.host.name}</span>
                    )}
                  </p>
                </div>
              )}
              {slot && (
                <p className="meta mt-4 text-night-soft">
                  {dayRange(slot.days, true)} · {formatClock(slot.start)}–{formatClock(slot.end)} PHT
                </p>
              )}
              <div className="mt-8 flex items-center gap-4">
                <ProgramPlay size="lg" tone="dark" program={program} onAir={live} />
                <p className="text-[15px] font-medium">{program.streamUrl ? (live ? 'Listen live' : 'Listen to the stream') : live ? 'Watch live' : 'Watch the episodes'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <section id="episodes" aria-labelledby="episodes-title" className="site-container scroll-mt-24 py-12 md:py-16">
        <h2 id="episodes-title" className="headline text-[36px] leading-none text-ink md:text-[56px]">
          Episodes
        </h2>
        <p className="meta mt-2 text-ink-soft">
          {program.episodes.length} available · {program.episodes.some((e) => e.videoId) ? 'press play to watch here' : 'press play to listen in the site player'}
        </p>
        <div className="mt-6 max-w-3xl">
          <EpisodeList program={program} />
        </div>
      </section>
      <RadioSeriesJsonLd program={program} description={program.description} />
      <JsonLd data={breadcrumbJsonLd([
          { name: 'Shows', path: '/shows' },
          { name: program.title, path: `/shows/${program.slug}` },
        ])} />
    </>
  )
}
