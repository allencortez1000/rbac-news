import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { requireAdmin } from '@/lib/admin/session'
import { listAds } from '@/lib/admin/data'
import { cx } from '@/lib/cx'
import { moveAd } from '../../actions'
import type { Notice } from '../../NoticeDialog'
import { noticeButtonClass } from '../../ui'
import { ActionButton, ActionForm } from '../ActionForm'
import { PageNotice } from '../PageNotice'

export const metadata: Metadata = { title: 'Advertisers' }

interface AdsPageProps {
  searchParams: Promise<{ saved?: string; deleted?: string; problem?: string }>
}

/** ↑ or ↓: with the window over the page while the video moves, until the list is back. */
function MoveButton({ id, title, direction, disabled }: { id: string; title: string; direction: 'up' | 'down'; disabled: boolean }) {
  return (
    <ActionForm action={moveAd} fields={{ id, direction }} busy={{ title: `Moving the video ${direction}…`, detail: `“${title}”` }}>
      <ActionButton
        disabled={disabled}
        label={direction === 'up' ? 'Move up: earlier on the page' : 'Move down: later on the page'}
        title={direction === 'up' ? 'Move up' : 'Move down'}
        className="grid size-10 place-items-center rounded-[2px] border border-rule text-[16px] transition-colors hover:border-ink disabled:opacity-30 disabled:hover:border-rule"
      >
        {direction === 'up' ? '↑' : '↓'}
      </ActionButton>
    </ActionForm>
  )
}

export default async function AdsPage({ searchParams }: AdsPageProps) {
  await requireAdmin()
  const { saved, deleted, problem } = await searchParams
  const ads = await listAds()
  const shown = ads.filter((ad) => ad.published).length
  // What was just done, in the window over the page.
  const notice: Notice | null = problem
    ? { tone: 'problem', title: 'That could not be done', text: problem }
    : saved
      ? {
          title: 'Saved',
          actions: (
            <a href="/advertise#advertisers" target="_blank" rel="noreferrer" className={noticeButtonClass}>
              See the Advertise page ↗
            </a>
          ),
        }
      : deleted
        ? { title: 'Deleted', text: 'The video is off the Advertise page.' }
        : null

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker text-ink-soft">
            {ads.length} video{ads.length === 1 ? '' : 's'}, {shown} on the Advertise page
          </p>
          <h1 className="headline mt-1 text-[40px] leading-[1] md:text-[52px]">Advertisers</h1>
          <p className="mt-3 max-w-[62ch] text-[16px] leading-snug text-ink-soft">
            Advertisers’ videos, shown on the{' '}
            <a href="/advertise#advertisers" target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-ink">
              Advertise page ↗
            </a>{' '}
            under “What we do.”, in this order.
          </p>
        </div>
        <ArrowButton href="/admin/ads/new" variant="dark">
          Add a video
        </ArrowButton>
      </div>

      {notice && <PageNotice params={['saved', 'deleted', 'problem']} {...notice} />}

      {ads.length === 0 ? (
        <div className="mt-10 rounded-[3px] border border-dashed border-field px-6 py-14 text-center">
          <p className="headline text-[28px] leading-tight">No videos yet.</p>
          <p className="mx-auto mt-2 max-w-[48ch] text-ink-soft">Add an advertiser’s video: it shows on the Advertise page. Until there is one, that part of the page stays hidden.</p>
        </div>
      ) : (
        <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {ads.map((ad, index) => (
            <li key={ad.id} className={cx('flex flex-col overflow-hidden rounded-[3px] border border-rule bg-paper-raised/60', !ad.published && 'opacity-70')}>
              <Link href={`/admin/ads/${ad.id}`} className="relative block aspect-video bg-black" tabIndex={-1} aria-hidden="true">
                {/* The first frame, or the picture set for it. */}
                {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                <video src={`${ad.video}#t=0.1`} poster={ad.poster ?? undefined} preload="metadata" muted playsInline className="pointer-events-none size-full object-contain" />
              </Link>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="kicker text-ink-soft">
                    {String(index + 1).padStart(2, '0')} · {ad.advertiser}
                  </span>
                  {!ad.published && <span className="kicker rounded-[2px] bg-ink px-1.5 py-0.5 text-[10.5px] text-white">Hidden</span>}
                </div>
                <Link href={`/admin/ads/${ad.id}`} className="mt-1 text-[17px] font-medium leading-snug hover:underline hover:underline-offset-4">
                  {ad.title}
                </Link>
                <div className="mt-auto flex items-center gap-2 pt-4">
                  <Link href={`/admin/ads/${ad.id}`} className="h-10 rounded-[2px] border border-ink px-4 text-[15px] leading-[38px] transition-colors hover:bg-ink hover:text-white">
                    Edit
                  </Link>
                  <span className="ml-auto" />
                  <MoveButton id={ad.id} title={ad.title} direction="up" disabled={index === 0} />
                  <MoveButton id={ad.id} title={ad.title} direction="down" disabled={index === ads.length - 1} />
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
