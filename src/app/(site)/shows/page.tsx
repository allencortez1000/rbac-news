import type { Metadata } from 'next'
import { JsonLd } from '@/components/site/StructuredData'
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo'
import { byAiringOrder, joinList } from '@/components/shows/format'
import { OnAirWidget } from '@/components/shows/OnAirWidget'
import { RadioSeriesJsonLd } from '@/components/shows/RadioSeriesJsonLd'
import { ScheduleTable } from '@/components/shows/ScheduleTable'
import { ShowCard } from '@/components/shows/ShowCard'
import { getLiveStatus, getOnAir, getProgramSummaries } from '@/lib/content'

export async function generateMetadata(): Promise<Metadata> {
  const programs = byAiringOrder(await getProgramSummaries())
  return pageMetadata({
    title: 'Shows',
    description: `RBAC News programmes: ${joinList(programs.map((p) => p.title))}. Schedule and episodes.`,
    path: '/shows',
  })
}

export default async function ShowsPage() {
  const [programs, slots, live] = await Promise.all([getProgramSummaries(), getOnAir(), getLiveStatus()])
  const ordered = byAiringOrder(programs)
  const onAirSlug = slots.onAir?.program.slug
  if (!ordered.length) {
    return (
      <div className="bg-night text-white" data-surface="night">
        <div className="site-container py-10 md:py-14">
          <h1 className="headline border-b border-night-rule pb-4 text-[56px] leading-[0.9] md:text-[120px]">Shows</h1>
          <p className="lead-text mt-8 max-w-xl text-night-soft">The programme schedule has not been published yet.</p>
          {live.isLive && (
            <a href="/live" className="btn-live mt-8">
              Watch live
            </a>
          )}
        </div>
      </div>
    )
  }
  return (
    <div className="bg-night text-white" data-surface="night">
      <div className="site-container py-10 md:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-night-rule pb-4">
          <h1 className="headline text-[56px] leading-[0.9] md:text-[120px]">Shows</h1>
          <p className="meta text-night-soft">{programs.length} programs</p>
        </div>
        <div className="mt-8 max-w-xl">
          <OnAirWidget onAir={slots.onAir} next={slots.next} />
        </div>
        <ul className="mt-12 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {ordered.map((program, index) => (
            <ShowCard key={program._id} program={program} index={index} onAir={program.slug === onAirSlug} featured={program.slug === live.nextProgram?.slug} />
          ))}
        </ul>
        {ordered.some((p) => p.schedule.length > 0) && (
        <section aria-labelledby="shows-schedule" className="mt-20 border-t border-night-rule pt-8">
          <h2 id="shows-schedule" className="headline text-[36px] leading-none md:text-[56px]">
            Weekly schedule
          </h2>
          <div className="mt-6">
            <ScheduleTable programs={ordered} tone="dark" live={live.isLive} />
          </div>
          <p className="meta mt-4 text-night-soft">All times Philippine Standard Time (Asia/Manila), as announced by each programme. Programmes not listed here have no published schedule.</p>
        </section>
        )}
      </div>
      {ordered.map((program) => (
        <RadioSeriesJsonLd key={program._id} program={program} />
      ))}
      <JsonLd data={breadcrumbJsonLd([{ name: 'Shows', path: '/shows' }])} />
    </div>
  )
}
