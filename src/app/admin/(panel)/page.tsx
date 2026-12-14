import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { legacyChanges, listStories, type LegacyChanges } from '@/lib/admin/data'
import { PER_PAGE_CHOICES, PER_PAGE_COOKIE, pageLinks, paginate, perPage } from '@/lib/admin/paging'
import { requireAdmin } from '@/lib/admin/session'
import type { AdminStory } from '@/lib/admin/store'
import {
  EVERY_STORY,
  NOTICES,
  PLACEMENTS,
  SORTS,
  STATUSES,
  TIMES,
  filterStories,
  isFiltered,
  listHref,
  readListQuery,
  sortStories,
  statusOf,
  type ListQuery,
  type Placement,
  type Status,
} from '@/lib/admin/storyList'
import { isDue } from '@/lib/admin/scheduled'
import { manilaDayOf, upcomingStories } from '@/lib/admin/stories'
import { cx } from '@/lib/cx'
import { formatDate, formatTime, formatWhen, relativeTime } from '@/lib/dates'
import { currentTime } from '@/lib/now'
import { SECTIONS, SECTION_LABELS, type Section } from '@/lib/sections'
import { cancelSchedule, copyLegacyChanges, deleteStoryFromList, movePick, setStoryShown } from '../actions'
import { inPickOrder } from '@/components/home/todayPicks'
import type { Notice } from '../NoticeDialog'
import { controlClass, errorClass, noticeButtonClass, noticeClass } from '../ui'
import { ActionButton, ActionForm } from './ActionForm'
import { AutoSubmitSelect } from './AutoSubmitSelect'
import { ClockOffIcon, CloseIcon, EditIcon, ExternalIcon, EyeIcon, EyeOffIcon, SearchIcon, SortIcon, TrashIcon } from './icons'
import { PageNotice } from './PageNotice'
import { PublishDue } from './PublishDue'

export const metadata: Metadata = { title: 'Stories' }

type Param = 'q' | 'section' | 'status' | 'place' | 'when' | 'sort' | 'page' | 'per' | 'saved' | 'deleted' | 'copied' | 'problem' | 'did' | 'story'

interface StoriesPageProps {
  searchParams: Promise<Partial<Record<Param, string>>>
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** A row's labelled button (Edit). */
const rowButton =
  'inline-flex h-9 items-center gap-1.5 rounded-[2px] border border-ink/25 bg-paper-raised px-3 text-[14px] text-ink transition-colors hover:border-ink hover:bg-white'
/** A row's button with only an icon (View, Hide, Show, Delete): aria-label names it, title explains it on hover. */
const iconButton =
  'grid size-9 place-items-center rounded-[2px] border border-transparent text-ink-soft transition-colors hover:border-ink/25 hover:bg-white hover:text-ink disabled:cursor-wait disabled:opacity-50'

/** What the admin saved before the site had its database, and the button that copies it there (once). */
function LegacyNotice({ changes }: { changes: LegacyChanges }) {
  const parts = [
    changes.stories > 0 && count(changes.stories, 'story', 'stories'),
    changes.deleted > 0 && count(changes.deleted, 'deleted story', 'deleted stories'),
    changes.ads > 0 && count(changes.ads, 'advertiser’s video', 'advertisers’ videos'),
    changes.live && 'the live addresses',
  ].filter(Boolean)
  return (
    <ActionForm
      action={copyLegacyChanges}
      busy={{ title: 'Copying into the database…', detail: 'What was saved here before the site had its database.' }}
      role="status"
      className={cx(noticeClass, 'flex flex-wrap items-center gap-x-4 gap-y-3')}
    >
      <span className="min-w-[260px] flex-1">
        Saved here before the site had its database, and not in it yet: {parts.join(', ')}
        {changes.files.length > 0 && `, with ${count(changes.files.length, 'uploaded file', 'uploaded files')}`}. Copy them into the database to show them on the site.
      </span>
      <ActionButton className="h-10 rounded-[2px] bg-ink px-4 text-[15px] text-white transition-colors hover:bg-rbac-red disabled:opacity-60">
        Copy into the database
      </ActionButton>
    </ActionForm>
  )
}

/** A link of the window over the page to a story on the site. */
function SeeIt({ story }: { story: AdminStory }) {
  return (
    <a href={`/${story.article.section}/${story.article.slug}`} target="_blank" rel="noreferrer" className={noticeButtonClass}>
      See it on the site ↗
    </a>
  )
}

interface ListNoticeFacts {
  /** The story a form saved (?saved=), or one a button of the list acted on (?did=, ?story=). */
  savedStory?: AdminStory
  actedOn?: AdminStory
  /** This view of the list, for Undo to come back to. */
  here: string
  now: Date
}

/**
 * What the list says, in the window over the page, after a form that opened it saved or deleted a
 * story, or after one of its own buttons did something (see NOTICES); null when it says nothing.
 */
function listNotice(params: Partial<Record<Param, string>>, { savedStory, actedOn, here, now }: ListNoticeFacts): Notice | null {
  if (params.problem) return { tone: 'problem', title: 'That could not be done', text: params.problem }
  if (savedStory) {
    const name = `“${savedStory.article.title}”`
    if (savedStory.published) return { title: 'Saved', text: `${name} is on the site.`, actions: <SeeIt story={savedStory} /> }
    if (savedStory.schedule === 'scheduled') return { title: 'Saved', text: `${name} goes out by itself ${formatWhen(savedStory.article.publishedAt, now, true)}.` }
    return { title: 'Saved', text: `${name} is hidden: the site does not show it.` }
  }
  if (actedOn) {
    const name = `“${actedOn.article.title}”`
    if (params.did === 'hid')
      return {
        title: 'Hidden',
        text: `${name} is hidden: the site no longer shows it.`,
        actions: (
          <ActionForm action={setStoryShown} fields={{ id: actedOn.article._id, show: '1', back: here }} busy={{ title: 'Putting the story back on the site…', detail: name }}>
            <ActionButton className={noticeButtonClass}>Undo</ActionButton>
          </ActionForm>
        ),
      }
    if (params.did === 'out') return { title: 'On the site', text: `${name} is on the site now, before its time.`, actions: <SeeIt story={actedOn} /> }
    if (params.did === 'unscheduled') return { title: 'Schedule cancelled', text: `${name} will not go out: it stays here, hidden.` }
    if (params.did === 'showed') return { title: 'On the site', text: `${name} shows on the site again.`, actions: <SeeIt story={actedOn} /> }
  }
  if (params.deleted) return { title: 'Deleted', text: params.deleted === '1' ? 'The story is off the site and out of this list.' : `“${params.deleted}” is off the site and out of this list.` }
  if (params.copied !== undefined) return { title: 'Copied into the database', text: 'What was saved here before shows on the site now.' }
  return null
}

function Badge({ children, tone = 'plain' }: { children: string; tone?: 'plain' | 'red' | 'dark' }) {
  return (
    <span
      className={cx(
        'kicker rounded-[2px] px-1.5 py-0.5 text-[10.5px]',
        tone === 'red' && 'bg-rbac-red text-white',
        tone === 'dark' && 'bg-ink text-white',
        tone === 'plain' && 'border border-rule text-ink-soft',
      )}
    >
      {children}
    </span>
  )
}

function placementBadges(story: AdminStory) {
  const a = story.article
  return [
    a.breaking && <Badge key="breaking" tone="red">Breaking</Badge>,
    a.featured && <Badge key="featured" tone="dark">Big Story</Badge>,
    a.top5 && <Badge key="top5">5 things</Badge>,
    a.documentary && <Badge key="documentary">Documentary</Badge>,
    story.filler && <Badge key="filler">Hourly filler</Badge>,
  ].filter(Boolean)
}

/** Why an hourly filler stayed out. */
const SKIPPED_NOTE = 'An hourly filler that stayed out: another story went out in the hour before its time.'

function StatusPill({ story }: { story: AdminStory }) {
  if (story.published) {
    return (
      <span className="inline-flex items-center gap-2 whitespace-nowrap text-[14px] text-ink">
        <span className="size-2 rounded-full bg-ink" aria-hidden="true" />
        On the site
      </span>
    )
  }
  if (story.schedule === 'scheduled') {
    return (
      <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-ink px-2.5 py-0.5 text-[13.5px] text-ink">
        <span className="size-2 rounded-full bg-rbac-red" aria-hidden="true" />
        Scheduled
      </span>
    )
  }
  return (
    <span
      title={story.schedule === 'skipped' ? SKIPPED_NOTE : undefined}
      className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-dashed border-ink/45 px-2.5 py-0.5 text-[13.5px] text-ink-soft"
    >
      <span className="size-2 rounded-full border border-ink-soft" aria-hidden="true" />
      {story.schedule === 'skipped' ? 'Skipped' : 'Hidden'}
    </span>
  )
}

/**
 * The stories waiting to go out, soonest first, each with buttons to put it out now or cancel its
 * schedule (the head's review, R4); then today's hourly fillers that stayed out.
 */
function Upcoming({ stories, skipped, back, now }: { stories: AdminStory[]; skipped: AdminStory[]; back: string; now: Date }) {
  return (
    <section aria-labelledby="upcoming-title" className="mt-8">
      <h2 id="upcoming-title" className="kicker text-ink-soft">
        Upcoming
      </h2>
      <ol className="mt-3 divide-y divide-rule rounded-[3px] border border-rule bg-paper-raised/60">
        {stories.map(({ article: a, filler }) => {
          const edit = `/admin/stories/${encodeURIComponent(a._id)}`
          return (
            <li key={a._id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <span className="meta w-[9.5rem] shrink-0 text-ink">{isDue({ published: false, schedule: 'scheduled', publishedAt: a.publishedAt }, now) ? 'Going out now' : formatWhen(a.publishedAt, now)}</span>
              <span className="flex min-w-[200px] flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                <Link href={edit} className="text-[15.5px] font-medium leading-snug text-ink hover:underline hover:underline-offset-4">
                  {a.title}
                </Link>
                {filler && <Badge>Hourly filler</Badge>}
              </span>
              <span className="flex flex-wrap items-center gap-1.5">
                <Link href={edit} className={rowButton}>
                  <EditIcon />
                  Edit
                </Link>
                <ActionForm action={setStoryShown} fields={{ id: a._id, show: '1', back }} busy={{ title: 'Putting the story out now…', detail: `“${a.title}”` }}>
                  <ActionButton label={`Put “${a.title}” out now`} className={rowButton}>
                    <EyeIcon />
                    Publish now
                  </ActionButton>
                </ActionForm>
                <ActionForm
                  action={cancelSchedule}
                  fields={{ id: a._id, back }}
                  confirm={`Cancel the schedule of “${a.title}”? It stays here, hidden, until you show it or schedule it again.`}
                  fallback={edit}
                  busy={{ title: 'Cancelling the schedule…', detail: `“${a.title}”` }}
                >
                  <ActionButton label={`Cancel the schedule of “${a.title}”`} className={rowButton}>
                    <ClockOffIcon />
                    Cancel
                  </ActionButton>
                </ActionForm>
              </span>
            </li>
          )
        })}
        {skipped.map(({ article: a }) => (
          <li key={a._id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-ink-soft">
            <span className="meta w-[9.5rem] shrink-0">Skipped, {formatTime(a.publishedAt)}</span>
            <span className="min-w-[200px] flex-1 text-[15px] leading-snug">
              <Link href={`/admin/stories/${encodeURIComponent(a._id)}`} className="hover:text-ink hover:underline hover:underline-offset-4">
                {a.title}
              </Link>
              <span className="block text-[13.5px]">{SKIPPED_NOTE}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Who last saved the story here, and when; or that it came with the site. */
function savedLine(story: AdminStory, now: Date): string {
  if (!story.savedAt) return 'Came with the site'
  const when = relativeTime(story.savedAt, now)
  const who = story.savedBy ? ` by ${story.savedBy}` : ''
  return story.origin === 'new' ? `Written here ${when}${who}` : `Edited ${when}${who}`
}

interface Tile {
  key: Placement
  count: number
  /** What the count is of: "on the site" unless said. */
  unit?: string
  note: string
}

/** The home page's places, as the stories on the site fill them (see src/components/home/homeStories.ts). */
function placementTiles(all: AdminStory[], now: Date): Tile[] {
  const onSite = sortStories(
    all.filter((s) => s.published),
    'newest',
  )
  const ticked = (key: Placement) => onSite.filter((s) => s.article[key])
  const [big, breaking, documentaries] = [ticked('featured'), ticked('breaking'), ticked('documentary')]
  // "5 things today" counts today's picks alone: the strip shows no other (see selectToday).
  const today = manilaDayOf(now.toISOString())
  const five = ticked('top5').filter((s) => manilaDayOf(s.article.publishedAt) === today)
  return [
    {
      key: 'featured',
      count: big.length,
      note: big[0] ? `Leads its section on the home page: “${big[0].article.title}”` : 'None ticked: each section leads with its newest story.',
    },
    {
      key: 'top5',
      count: five.length,
      unit: 'picked today',
      note:
        five.length === 0
          ? 'None picked today: today’s newest stories fill the strip under the banner.'
          : five.length >= 5
            ? 'The strip under the banner is full: 5 picked today.'
            : `In the strip under the banner; today’s newest fill the other ${5 - five.length}.`,
    },
    {
      key: 'breaking',
      count: breaking.length,
      note: breaking[0] ? `In the red strip of every page and the home page’s ticker: “${breaking[0].article.title}”` : 'None ticked: no red strip; the ticker shows the latest stories.',
    },
    {
      key: 'documentary',
      count: documentaries.length,
      note: documentaries.length ? 'In the Documentaries band of the home page.' : 'None ticked: no Documentaries band.',
    },
  ]
}

const orderButton = 'grid size-9 place-items-center rounded-[2px] border border-rule bg-paper-raised text-[16px] transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-40'

/**
 * Today's "5 things today" picks in the order the strip under the home page's banner shows them,
 * with buttons to move each up or down (the head's review, R5). The first five are on the site.
 */
function PickOrder({ picks, back }: { picks: AdminStory['article'][]; back: string }) {
  const move = (article: AdminStory['article'], direction: 'up' | 'down', can: boolean) => {
    const label = `Move “${article.title}” ${direction}`
    const arrow = direction === 'up' ? '↑' : '↓'
    if (!can)
      return (
        <button type="button" disabled aria-label={label} className={orderButton}>
          {arrow}
        </button>
      )
    return (
      <ActionForm action={movePick} fields={{ id: article._id, direction, back }} busy={{ title: `Moving the story ${direction}…`, detail: `“${article.title}”` }}>
        <ActionButton label={label} className={orderButton}>
          {arrow}
        </ActionButton>
      </ActionForm>
    )
  }
  return (
    <section aria-labelledby="order-title" className="mt-4 rounded-[3px] border border-rule bg-paper-raised/60 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="order-title" className="kicker text-ink">
          Order of “5 things today”
        </h2>
        <p className="text-[13.5px] text-ink-soft">
          {picks.length > 5 ? `${picks.length} picked: only the first 5 show.` : 'The strip under the home page’s banner shows them in this order.'}
        </p>
      </div>
      <ol className="mt-3 divide-y divide-rule">
        {picks.map((article, i) => (
          <li key={article._id} className={cx('flex items-center gap-3 py-2', i >= 5 && 'opacity-60')}>
            <span className="mono w-7 shrink-0 text-[15px] tabular-nums">{String(i + 1).padStart(2, '0')}</span>
            <Link href={`/admin/stories/${encodeURIComponent(article._id)}`} className="min-w-0 flex-1 truncate text-[15.5px] hover:underline hover:underline-offset-4">
              {article.title}
            </Link>
            <div className="flex shrink-0 gap-1.5">
              {move(article, 'up', i > 0)}
              {move(article, 'down', i < picks.length - 1)}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Removes one filter. */
function Chip({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-label={`Remove the filter: ${label}`}
      className="inline-flex items-center gap-1.5 rounded-full border border-ink/30 bg-paper-raised py-1 pl-3 pr-2 text-[14px] text-ink transition-colors hover:border-ink hover:bg-white"
    >
      {children}
      <CloseIcon size={14} />
    </Link>
  )
}

/** A column's title that orders the list by it, with an arrow when it does. */
function SortHeader({ href, direction, children }: { href: string; direction: 'up' | 'down' | null; children: ReactNode }) {
  return (
    <Link href={href} className={cx('inline-flex items-center gap-1 transition-colors hover:text-ink', direction && 'text-ink')}>
      {children}
      <SortIcon direction={direction} size={14} />
    </Link>
  )
}

const pagerItem = 'flex h-9 min-w-9 items-center justify-center rounded-[2px] px-2.5 text-[14px] tabular-nums transition-colors'

/** Previous and Next, and the numbers of the first, the last and the nearby pages (on a phone: "Page 2 of 8"). */
function Pager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  const previous = (
    <>
      <span aria-hidden="true">←</span>
      <span className="sr-only sm:not-sr-only sm:ml-1.5">Previous</span>
    </>
  )
  const next = (
    <>
      <span className="sr-only sm:not-sr-only sm:mr-1.5">Next</span>
      <span aria-hidden="true">→</span>
    </>
  )
  return (
    <nav aria-label="Pages of stories" className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start sm:gap-1">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={cx(pagerItem, 'hover:bg-white')}>
          {previous}
        </Link>
      ) : (
        <span aria-hidden="true" className={cx(pagerItem, 'text-ink-soft/40')}>
          {previous}
        </span>
      )}
      <span className="meta text-ink-soft sm:hidden">
        Page {page} of {pages}
      </span>
      <span className="hidden items-center gap-1 sm:flex">
        {pageLinks(page, pages).map((n, i) =>
          n === null ? (
            <span key={`gap-${i}`} aria-hidden="true" className="px-1 text-ink-soft">
              …
            </span>
          ) : (
            <Link
              key={n}
              href={href(n)}
              aria-label={`Page ${n}`}
              aria-current={n === page ? 'page' : undefined}
              className={cx(pagerItem, n === page ? 'bg-ink text-white' : 'hover:bg-white')}
            >
              {n}
            </Link>
          ),
        )}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} rel="next" className={cx(pagerItem, 'hover:bg-white')}>
          {next}
        </Link>
      ) : (
        <span aria-hidden="true" className={cx(pagerItem, 'text-ink-soft/40')}>
          {next}
        </span>
      )}
    </nav>
  )
}

/** One story of the list: a row of the table on a computer, a card on a phone. */
function StoryRow({ story, back, now }: { story: AdminStory; back: string; now: Date }) {
  const a = story.article
  const edit = `/admin/stories/${encodeURIComponent(a._id)}`
  const date = (
    <>
      {formatDate(a.publishedAt)}, {formatTime(a.publishedAt)}
    </>
  )
  const scheduled = story.schedule === 'scheduled'
  return (
    <tr className={cx('block border-b border-rule transition-colors last:border-b-0 hover:bg-paper-raised md:table-row', !story.published && 'bg-paper/50')}>
      <td className="block px-4 pt-4 md:table-cell md:py-3.5 md:pl-5 md:pr-4 md:align-middle">
        <div className="flex items-center gap-4">
          <Link href={edit} tabIndex={-1} aria-hidden="true" className="relative hidden h-[54px] w-24 shrink-0 overflow-hidden rounded-[2px] bg-rule sm:block">
            <Image src={a.heroImage.url} alt="" fill sizes="96px" className={cx('object-cover', !story.published && 'opacity-60 grayscale')} />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="kicker text-ink-soft">{a.kicker}</span>
              {placementBadges(story)}
            </div>
            <Link href={edit} className="mt-1 line-clamp-2 text-[16.5px] font-medium leading-snug text-ink hover:underline hover:underline-offset-4">
              {a.title}
            </Link>
            <p className="meta mt-1 text-ink-soft">
              By {a.author.name} · {savedLine(story, now)}
            </p>
          </div>
        </div>
      </td>
      <td className="hidden px-4 py-3.5 align-middle text-[15px] md:table-cell">{SECTION_LABELS[a.section]}</td>
      <td className="hidden px-4 py-3.5 align-middle md:table-cell">
        <StatusPill story={story} />
      </td>
      <td className="hidden whitespace-nowrap px-4 py-3.5 align-middle md:table-cell">
        <span className="block text-[15px]">{formatDate(a.publishedAt)}</span>
        <span className="meta text-ink-soft">{formatTime(a.publishedAt)}</span>
      </td>
      <td className="block px-4 pb-4 pt-3 md:table-cell md:py-3.5 md:pl-4 md:pr-5 md:align-middle">
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[14px] text-ink-soft md:hidden">
          <StatusPill story={story} />
          <span>{SECTION_LABELS[a.section]}</span>
          <span>{date}</span>
        </div>
        <div className="flex items-center gap-1 md:justify-end">
          <Link href={edit} className={rowButton}>
            <EditIcon />
            Edit
          </Link>
          {story.published ? (
            <a
              href={`/${a.section}/${a.slug}`}
              target="_blank"
              rel="noreferrer"
              aria-label={`See “${a.title}” on the site (opens a new tab)`}
              title="See it on the site"
              className={iconButton}
            >
              <ExternalIcon />
            </a>
          ) : (
            <span aria-hidden="true" className={cx(iconButton, 'pointer-events-none opacity-30')}>
              <ExternalIcon />
            </span>
          )}
          <ActionForm
            action={setStoryShown}
            fields={{ id: a._id, show: story.published ? '0' : '1', back }}
            busy={{
              title: story.published ? 'Hiding the story from the site…' : scheduled ? 'Putting the story out now…' : 'Putting the story back on the site…',
              detail: `“${a.title}”`,
            }}
          >
            <ActionButton
              label={story.published ? `Hide “${a.title}” from the site` : scheduled ? `Put “${a.title}” out now` : `Show “${a.title}” on the site`}
              title={story.published ? 'Hide from the site' : scheduled ? 'Publish now, before its time' : 'Show on the site'}
              className={iconButton}
            >
              {story.published ? <EyeOffIcon /> : <EyeIcon />}
            </ActionButton>
          </ActionForm>
          {scheduled && (
            <ActionForm
              action={cancelSchedule}
              fields={{ id: a._id, back }}
              confirm={`Cancel the schedule of “${a.title}”? It stays here, hidden, until you show it or schedule it again.`}
              fallback={edit}
              busy={{ title: 'Cancelling the schedule…', detail: `“${a.title}”` }}
            >
              <ActionButton label={`Cancel the schedule of “${a.title}”`} title="Cancel the schedule" className={iconButton}>
                <ClockOffIcon />
              </ActionButton>
            </ActionForm>
          )}
          {/* Delete asks first. Without the page's script it cannot, so it opens the story, whose own Delete asks too. */}
          <ActionForm
            action={deleteStoryFromList}
            fields={{ id: a._id, back }}
            confirm={`Delete “${a.title}”? It comes off the site and out of this list for good.`}
            fallback={edit}
            busy={{ title: 'Deleting the story…', detail: `“${a.title}”` }}
          >
            <ActionButton label={`Delete “${a.title}”`} title="Delete" className={cx(iconButton, 'hover:border-rbac-red/40 hover:text-rbac-red-deep')}>
              <TrashIcon />
            </ActionButton>
          </ActionForm>
        </div>
      </td>
    </tr>
  )
}

export default async function StoriesPage({ searchParams }: StoriesPageProps) {
  await requireAdmin()
  const params = await searchParams
  const query = readListQuery(params, SECTIONS)
  const per = perPage(params.per, (await cookies()).get(PER_PAGE_COOKIE)?.value)
  const now = currentTime()
  // Said on the page, not in a window: it is why the list is empty.
  let unreadable: string | null = null
  let all: AdminStory[] = []
  try {
    all = await listStories()
  } catch (error) {
    console.error('[admin] the stories could not be read', error)
    unreadable = `The stories could not be read: ${error instanceof Error ? error.message : error}. Reload the page in a moment.`
  }
  const legacy = await legacyChanges().catch(() => null)

  // The stories the filters ask for, whether on the site or hidden (the tabs count both), then those of the tab.
  const anyStatus = filterStories(all, query, now, 'status')
  const statusCount: Record<Status | '', number> = {
    '': anyStatus.length,
    live: anyStatus.filter((s) => statusOf(s) === 'live').length,
    scheduled: anyStatus.filter((s) => statusOf(s) === 'scheduled').length,
    hidden: anyStatus.filter((s) => statusOf(s) === 'hidden').length,
  }
  const shown = sortStories(query.status ? anyStatus.filter((s) => statusOf(s) === query.status) : anyStatus, query.sort)
  const { page, pages, from, to, items } = paginate(shown, params.page, per)
  /** This view of the list, for the buttons on it to come back to. */
  const here = listHref(query, {}, { per, page })
  /** Another view of the list, from its first page. */
  const view = (change: Partial<ListQuery>) => listHref(query, change, { per })
  const pageHref = (n: number) => listHref(query, {}, { per, page: n })

  const find = (id?: string) => (id ? all.find((s) => s.article._id === id) : undefined)
  const savedStory = find(params.saved)
  const actedOn = ['hid', 'showed', 'out', 'unscheduled'].includes(params.did ?? '') ? find(params.story) : undefined
  const notice = listNotice(params, { savedStory, actedOn, here, now })
  const tiles = placementTiles(all, currentTime())
  const pickDay = manilaDayOf(currentTime().toISOString())
  const picks = inPickOrder(all.filter((s) => s.published && s.article.top5 && manilaDayOf(s.article.publishedAt) === pickDay).map((s) => s.article))
  const hiddenTotal = all.filter((s) => statusOf(s) === 'hidden').length
  // The schedule (the head's review, R4): what waits to go out, and today's fillers that stayed out.
  const upcoming = upcomingStories(all)
  const skippedToday = all.filter((s) => s.schedule === 'skipped' && manilaDayOf(s.article.publishedAt) === pickDay)
  const late = upcoming.some((s) => isDue({ ...s, publishedAt: s.article.publishedAt }, now))
  const dateSort = query.sort === 'newest' ? 'down' : query.sort === 'oldest' ? 'up' : null
  const clearAll = listHref(EVERY_STORY, { sort: query.sort }, { per })
  // An empty list: no stories at all, an empty tab (and nothing else asked), or no match.
  const onlyTab = Boolean(query.status) && !isFiltered({ ...query, status: '' })
  const empty =
    all.length === 0
      ? { title: 'No stories yet.', hint: 'Write the first one.', link: null }
      : onlyTab && query.status === 'hidden'
        ? { title: 'No hidden stories.', hint: 'Every story is on the site or scheduled. To hide one, press its eye button.', link: { href: view({ status: '' }), text: 'See all stories' } }
        : onlyTab && query.status === 'scheduled'
          ? { title: 'No story is scheduled.', hint: 'To schedule one, choose “Schedule” in its form and give the time it goes out.', link: { href: view({ status: '' }), text: 'See all stories' } }
          : onlyTab
          ? { title: 'No story is on the site.', hint: 'Every story is hidden.', link: { href: view({ status: '' }), text: 'See all stories' } }
          : { title: 'No story matches.', hint: 'Try another search, or clear the filters.', link: { href: clearAll, text: 'Clear the filters' } }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker text-ink-soft">
            {count(all.length, 'story', 'stories')}
            {upcoming.length > 0 && `, ${upcoming.length} scheduled`}
            {hiddenTotal > 0 && `, ${hiddenTotal} hidden`}
          </p>
          <h1 className="headline mt-1 text-[40px] leading-[1] md:text-[52px]">Stories</h1>
        </div>
        <ArrowButton href="/admin/stories/new" variant="dark">
          New story
        </ArrowButton>
      </div>

      {/* What was just done, in the window over the page. */}
      {notice && <PageNotice params={NOTICES} {...notice} />}
      <div className="mt-6 space-y-3 empty:hidden">
        {unreadable && (
          <p role="alert" className={errorClass}>
            {unreadable}
          </p>
        )}
        {legacy && <LegacyNotice changes={legacy} />}
      </div>

      {late && <PublishDue />}
      {(upcoming.length > 0 || skippedToday.length > 0) && <Upcoming stories={upcoming} skipped={skippedToday} back={here} now={now} />}

      <section aria-labelledby="places-title" className="mt-8">
        <h2 id="places-title" className="kicker text-ink-soft">
          On the home page
        </h2>
        <ul className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {tiles.map((tile) => {
            const active = query.place === tile.key
            return (
              <li key={tile.key}>
                <Link
                  href={active ? listHref(EVERY_STORY, {}, { per }) : listHref(EVERY_STORY, { place: tile.key, status: 'live' }, { per })}
                  aria-current={active ? 'true' : undefined}
                  className={cx(
                    'flex h-full flex-col rounded-[3px] border p-3 transition-colors sm:p-4',
                    active ? 'border-ink bg-white' : 'border-rule bg-paper-raised/60 hover:border-ink/50 hover:bg-paper-raised',
                  )}
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="kicker text-ink">{PLACEMENTS[tile.key]}</span>
                    <span className="meta hidden text-ink-soft sm:inline">{active ? 'Filtered ✕' : 'Filter'}</span>
                  </span>
                  <span className="mt-3 flex items-baseline gap-2">
                    <span className={cx('text-[30px] font-medium leading-none tabular-nums', tile.count === 0 && 'text-ink-soft')}>{tile.count}</span>
                    <span className="text-[14px] text-ink-soft">{tile.unit ?? 'on the site'}</span>
                  </span>
                  <span className="mt-2 line-clamp-2 text-[13.5px] leading-snug text-ink-soft">{tile.note}</span>
                </Link>
              </li>
            )
          })}
        </ul>
        {picks.length > 0 && <PickOrder picks={picks} back={here} />}
      </section>

      <section aria-label="The stories" className="mt-8 overflow-hidden rounded-[3px] border border-rule bg-paper-raised/50">
        <nav aria-label="On the site or hidden" className="flex gap-1 overflow-x-auto border-b border-rule px-2 md:px-3">
          {(['', 'live', 'scheduled', 'hidden'] as const).map((key) => {
            const active = query.status === key
            return (
              <Link
                key={key || 'all'}
                href={view({ status: key })}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  '-mb-px flex shrink-0 items-center gap-2 border-b-2 px-2.5 py-3.5 text-[15px] transition-colors sm:px-3',
                  active ? 'border-ink font-medium text-ink' : 'border-transparent text-ink-soft hover:text-ink',
                )}
              >
                {key ? STATUSES[key] : 'All'}
                <span className={cx('meta rounded-[2px] px-1.5 text-[11px] leading-5', active ? 'bg-ink text-white' : 'bg-paper text-ink-soft')}>{statusCount[key]}</span>
              </Link>
            )
          })}
        </nav>

        <form id="story-filters" method="get" action="/admin" role="search" className="flex flex-wrap items-center gap-3 p-3 md:p-4">
          {query.status && <input type="hidden" name="status" value={query.status} />}
          <div className="relative min-w-[240px] flex-[1_1_320px]">
            <label htmlFor="q" className="sr-only">
              Search the stories
            </label>
            <SearchIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
            <input id="q" name="q" type="search" defaultValue={query.q} placeholder="Search headlines, kickers, summaries…" className={cx(controlClass, 'h-11 pl-11')} />
          </div>
          <AutoSubmitSelect
            id="section"
            name="section"
            label="Section"
            value={query.section}
            options={[['', 'All sections'], ...SECTIONS.map((s) => [s, SECTION_LABELS[s]] as const)]}
            className="flex-[1_1_40%] sm:flex-none"
          />
          <AutoSubmitSelect
            id="place"
            name="place"
            label="Placement"
            value={query.place}
            options={[['', 'Any placement'], ...Object.entries(PLACEMENTS)]}
            className="flex-[1_1_40%] sm:flex-none"
          />
          <AutoSubmitSelect id="when" name="when" label="Date" value={query.when} options={[['', 'Any date'], ...Object.entries(TIMES)]} className="flex-[1_1_40%] sm:flex-none" />
          <AutoSubmitSelect id="sort" name="sort" label="Order" value={query.sort} options={Object.entries(SORTS)} className="flex-[1_1_40%] sm:flex-none" />
          <button type="submit" className="h-11 basis-full rounded-[2px] bg-ink px-5 text-[15px] text-white transition-colors hover:bg-black sm:basis-auto">
            Search
          </button>
        </form>

        {isFiltered(query) && (
          <div className="flex flex-wrap items-center gap-2 border-t border-rule px-3 py-3 md:px-4">
            <span className="kicker mr-1 text-ink-soft">Filtered by</span>
            {query.q && (
              <Chip href={view({ q: '' })} label={`the search “${query.q}”`}>
                “{query.q}”
              </Chip>
            )}
            {query.section && (
              <Chip href={view({ section: '' })} label={SECTION_LABELS[query.section as Section]}>
                {SECTION_LABELS[query.section as Section]}
              </Chip>
            )}
            {query.status && (
              <Chip href={view({ status: '' })} label={STATUSES[query.status]}>
                {STATUSES[query.status]}
              </Chip>
            )}
            {query.place && (
              <Chip href={view({ place: '' })} label={PLACEMENTS[query.place]}>
                {PLACEMENTS[query.place]}
              </Chip>
            )}
            {query.when && (
              <Chip href={view({ when: '' })} label={TIMES[query.when]}>
                {TIMES[query.when]}
              </Chip>
            )}
            <Link href={clearAll} className="ml-1 text-[14px] text-ink-soft underline underline-offset-4 hover:text-ink">
              Clear all
            </Link>
          </div>
        )}

        {shown.length === 0 ? (
          <div className="border-t border-rule px-4 py-14 text-center">
            <p className="text-[17px] font-medium">{empty.title}</p>
            <p className="mt-1.5 text-[15px] text-ink-soft">{empty.hint}</p>
            <div className="mt-5 flex justify-center">
              {empty.link ? (
                <Link href={empty.link.href} className={rowButton}>
                  {empty.link.text}
                </Link>
              ) : (
                <ArrowButton href="/admin/stories/new" variant="dark">
                  New story
                </ArrowButton>
              )}
            </div>
          </div>
        ) : (
          <>
            <table className="block w-full border-t border-rule text-left md:table">
              <caption className="sr-only">
                Stories {from} to {to} of {shown.length}
              </caption>
              <thead className="hidden md:table-header-group">
                <tr className="kicker border-b border-rule text-ink-soft">
                  <th scope="col" aria-sort={query.sort === 'title' ? 'ascending' : undefined} className="py-3 pl-5 pr-4 font-normal">
                    <SortHeader href={view({ sort: query.sort === 'title' ? 'newest' : 'title' })} direction={query.sort === 'title' ? 'up' : null}>
                      Story
                    </SortHeader>
                  </th>
                  <th scope="col" className="px-4 py-3 font-normal">
                    Section
                  </th>
                  <th scope="col" className="px-4 py-3 font-normal">
                    Status
                  </th>
                  <th scope="col" aria-sort={dateSort === 'down' ? 'descending' : dateSort === 'up' ? 'ascending' : undefined} className="px-4 py-3 font-normal">
                    <SortHeader href={view({ sort: query.sort === 'newest' ? 'oldest' : 'newest' })} direction={dateSort}>
                      Date
                    </SortHeader>
                  </th>
                  <th scope="col" className="py-3 pl-4 pr-5 text-right font-normal">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="block md:table-row-group">
                {items.map((story) => (
                  <StoryRow key={story.article._id} story={story} back={here} now={now} />
                ))}
              </tbody>
            </table>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-rule px-4 py-3 md:px-5">
              <div className="flex flex-wrap items-center gap-3">
                <p className="meta text-ink-soft" aria-live="polite">
                  {pages > 1 ? `Showing ${from}–${to} of ${shown.length} stories` : `Showing ${count(shown.length, 'story', 'stories')}`}
                </p>
                <AutoSubmitSelect
                  id="per"
                  name="per"
                  label="Stories per page"
                  value={String(per)}
                  options={PER_PAGE_CHOICES.map((n) => [String(n), `${n} per page`] as const)}
                  form="story-filters"
                  remember={PER_PAGE_COOKIE}
                  compact
                />
              </div>
              {pages > 1 && <Pager page={page} pages={pages} href={pageHref} />}
            </div>
          </>
        )}
      </section>
    </>
  )
}
