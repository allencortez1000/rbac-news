import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { byAiringOrder, dayRange } from '@/components/shows/format'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { listPrograms, readFeaturedProgram } from '@/lib/admin/data'
import { requireAdmin } from '@/lib/admin/session'
import { airingRows } from '@/lib/admin/shows'
import { formatClock } from '@/lib/dates'
import type { Notice } from '../../NoticeDialog'
import { noticeButtonClass } from '../../ui'
import { PageNotice } from '../PageNotice'

export const metadata: Metadata = { title: 'Shows' }

interface ShowsPageProps {
  searchParams: Promise<{ saved?: string; deleted?: string; problem?: string }>
}

/**
 * The shows (the head's review, R9): every programme with its times on air, in the order they air
 * through the day, and the one the home page features. Each opens its form.
 */
export default async function ShowsAdminPage({ searchParams }: ShowsPageProps) {
  await requireAdmin()
  const { saved, deleted, problem } = await searchParams
  const [entries, featured] = await Promise.all([listPrograms(), readFeaturedProgram()])
  const shows = byAiringOrder(entries.map((entry) => entry.program))
  const scheduled = shows.filter((p) => p.schedule.length > 0).length
  const featuredShow = shows.find((p) => p.slug === featured) ?? null
  const savedShow = saved ? shows.find((p) => p._id === saved) : undefined
  // What was just done, in the window over the page.
  const notice: Notice | null = problem
    ? { tone: 'problem', title: 'That could not be done', text: problem }
    : saved
      ? {
          title: 'Saved',
          text: `${savedShow ? `“${savedShow.title}”: the` : 'The'} site shows the change within a minute.`,
          actions: savedShow && (
            <a href={`/shows/${savedShow.slug}`} target="_blank" rel="noreferrer" className={noticeButtonClass}>
              See its page ↗
            </a>
          ),
        }
      : deleted
        ? { title: 'Deleted', text: `“${deleted}” is off the Shows page, the weekly schedule and the home page.` }
        : null

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker text-ink-soft">
            {shows.length} show{shows.length === 1 ? '' : 's'}, {scheduled} on the weekly schedule
          </p>
          <h1 className="headline mt-1 text-[40px] leading-[1] md:text-[52px]">Shows</h1>
          <p className="mt-3 max-w-[62ch] text-[16px] leading-snug text-ink-soft">
            The programmes on the{' '}
            <a href="/shows" target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-ink">
              Shows page ↗
            </a>
            , with their hosts and times on air: the weekly schedule, the Live page and the home page’s Up next card follow them.
          </p>
        </div>
        <ArrowButton href="/admin/shows/new" variant="dark">
          Add a show
        </ArrowButton>
      </div>

      {notice && <PageNotice params={['saved', 'deleted', 'problem']} {...notice} />}
      <div className="mt-6 space-y-3">
        <p className="text-[15px] leading-snug">
          <span className="kicker mr-2 text-ink-soft">Featured on the home page</span>{' '}
          {featuredShow ? (
            <Link href={`/admin/shows/${encodeURIComponent(featuredShow._id)}`} className="font-medium underline-offset-4 hover:underline">
              {featuredShow.title}
            </Link>
          ) : (
            <span className="text-ink-soft">None: the Up next card shows the next show on the schedule.</span>
          )}
        </p>
      </div>

      {shows.length === 0 ? (
        <div className="mt-10 rounded-[3px] border border-dashed border-field px-6 py-14 text-center">
          <p className="headline text-[28px] leading-tight">No shows yet.</p>
          <p className="mx-auto mt-2 max-w-[48ch] text-ink-soft">Add a show: it appears on the Shows page, and on the weekly schedule once it has a time on air.</p>
        </div>
      ) : (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shows.map((show) => {
            const href = `/admin/shows/${encodeURIComponent(show._id)}`
            // Every time on air: "Mon, Wed, Fri · 9:00 AM–10:00 AM".
            const times = airingRows(show.schedule).map((row) => `${dayRange(row.days)} · ${formatClock(row.start)}–${formatClock(row.end)}`)
            return (
              <li key={show._id} className="flex flex-col overflow-hidden rounded-[3px] border border-rule bg-paper-raised/60">
                <Link href={href} className="relative block aspect-video bg-night" tabIndex={-1} aria-hidden="true">
                  {show.coverArt.url && <Image src={show.coverArt.url} alt="" fill sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" className="object-cover" />}
                  {show.slug === featured && <span className="kicker absolute left-3 top-3 rounded-[2px] bg-ink px-2 py-1 text-[11px] text-white">Featured</span>}
                </Link>
                <div className="flex flex-1 flex-col p-4">
                  {times.length ? (
                    times.map((time) => (
                      <p key={time} className="kicker text-ink-soft">
                        {time}
                      </p>
                    ))
                  ) : (
                    <p className="kicker text-ink-soft">Not on the weekly schedule</p>
                  )}
                  <Link href={href} className="mt-1 text-[19px] font-medium leading-snug hover:underline hover:underline-offset-4">
                    {show.title}
                  </Link>
                  {show.host && <p className="mt-0.5 text-[15px] text-ink-soft">with {show.host.name}</p>}
                  <div className="mt-auto pt-4">
                    <Link href={href} className="inline-block h-10 rounded-[2px] border border-ink px-4 text-[15px] leading-[38px] transition-colors hover:bg-ink hover:text-white">
                      Edit<span className="sr-only"> {show.title}</span>
                    </Link>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
