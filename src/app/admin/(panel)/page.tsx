import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { legacyChanges, listStories, type LegacyChanges } from '@/lib/admin/data'
import { requireAdmin } from '@/lib/admin/session'
import type { AdminStory } from '@/lib/admin/store'
import { cx } from '@/lib/cx'
import { formatDateTime } from '@/lib/dates'
import { SECTIONS, SECTION_LABELS, isSection } from '@/lib/sections'
import { copyLegacyChanges } from '../actions'
import { errorClass, fieldClass, noticeClass } from '../ui'

export const metadata: Metadata = { title: 'Stories' }

interface StoriesPageProps {
  searchParams: Promise<{ q?: string; section?: string; saved?: string; deleted?: string; copied?: string; problem?: string }>
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** What the admin saved before the site had its database, and the button that copies it there (once). */
function LegacyNotice({ changes }: { changes: LegacyChanges }) {
  const parts = [
    changes.stories > 0 && count(changes.stories, 'story', 'stories'),
    changes.deleted > 0 && count(changes.deleted, 'deleted story', 'deleted stories'),
    changes.ads > 0 && count(changes.ads, 'advertiser’s video', 'advertisers’ videos'),
    changes.live && 'the live addresses',
  ].filter(Boolean)
  return (
    <form action={copyLegacyChanges} role="status" className={cx(noticeClass, 'flex flex-wrap items-center gap-x-4 gap-y-3')}>
      <span className="min-w-[260px] flex-1">
        Saved here before the site had its database, and not in it yet: {parts.join(', ')}
        {changes.files.length > 0 && `, with ${count(changes.files.length, 'uploaded file', 'uploaded files')}`}. Copy them into the database to show them on the site.
      </span>
      <button type="submit" className="h-10 rounded-[2px] bg-ink px-4 text-[15px] text-white transition-colors hover:bg-rbac-red">
        Copy into the database
      </button>
    </form>
  )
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

function badges(story: AdminStory) {
  const a = story.article
  return [
    !story.published && <Badge key="hidden" tone="dark">Hidden</Badge>,
    a.breaking && <Badge key="breaking" tone="red">Breaking</Badge>,
    a.featured && <Badge key="featured">Big Story</Badge>,
    a.top5 && <Badge key="top5">5 things</Badge>,
    a.documentary && <Badge key="documentary">Documentary</Badge>,
    story.origin === 'new' && <Badge key="new">Written here</Badge>,
    story.origin === 'changed' && <Badge key="changed">Edited</Badge>,
  ].filter(Boolean)
}

export default async function StoriesPage({ searchParams }: StoriesPageProps) {
  await requireAdmin()
  const { q = '', section = '', saved, deleted, copied, problem: given } = await searchParams
  let problem: string | null = given ?? null
  let all: AdminStory[] = []
  try {
    all = await listStories()
  } catch (error) {
    console.error('[admin] the stories could not be read', error)
    problem = `The stories could not be read: ${error instanceof Error ? error.message : error}. Reload the page in a moment.`
  }
  const legacy = await legacyChanges().catch(() => null)
  const words = q.trim().toLowerCase()
  const shown = all.filter(
    (s) => (!isSection(section) || s.article.section === section) && (!words || `${s.article.title} ${s.article.kicker} ${s.article.dek}`.toLowerCase().includes(words)),
  )
  const savedStory = saved ? all.find((s) => s.article._id === saved) : undefined
  const hidden = all.filter((s) => !s.published).length

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker text-ink-soft">
            {all.length} stories{hidden > 0 && `, ${hidden} hidden`}
          </p>
          <h1 className="headline mt-1 text-[40px] leading-[1] md:text-[52px]">Stories</h1>
        </div>
        <ArrowButton href="/admin/stories/new" variant="dark">
          New story
        </ArrowButton>
      </div>

      <div className="mt-6 space-y-3">
        {problem && (
          <p role="alert" className={errorClass}>
            {problem}
          </p>
        )}
        {savedStory && (
          <p role="status" className={noticeClass}>
            Saved “{savedStory.article.title}”.{' '}
            {savedStory.published ? (
              <a href={`/${savedStory.article.section}/${savedStory.article.slug}`} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                See it on the site ↗
              </a>
            ) : (
              'It is hidden: the site does not show it.'
            )}
          </p>
        )}
        {deleted && (
          <p role="status" className={noticeClass}>
            The story was deleted.
          </p>
        )}
        {copied !== undefined && (
          <p role="status" className={noticeClass}>
            Copied into the database: what was saved here before shows on the site now.
          </p>
        )}
        {legacy && <LegacyNotice changes={legacy} />}
      </div>

      <form method="get" className="mt-8 flex flex-wrap items-end gap-3" role="search">
        <div className="min-w-[220px] flex-1">
          <label htmlFor="q" className="sr-only">
            Search the stories
          </label>
          <input id="q" name="q" type="search" defaultValue={q} placeholder="Search headlines…" className={cx(fieldClass, 'mt-0 h-11')} />
        </div>
        <div>
          <label htmlFor="section" className="sr-only">
            Section
          </label>
          <select id="section" name="section" defaultValue={isSection(section) ? section : ''} className={cx(fieldClass, 'mt-0 h-11 pr-8')}>
            <option value="">All sections</option>
            {SECTIONS.map((s) => (
              <option key={s} value={s}>
                {SECTION_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="h-11 rounded-[2px] border border-ink px-4 text-[15px] transition-colors hover:bg-ink hover:text-white">
          Search
        </button>
        {(words || isSection(section)) && (
          <Link href="/admin" className="h-11 px-2 text-[15px] leading-[44px] text-ink-soft underline-offset-4 hover:text-ink hover:underline">
            Clear
          </Link>
        )}
      </form>

      {shown.length === 0 ? (
        <p className="mt-10 text-ink-soft">No story matches.</p>
      ) : (
        <ul className="mt-6 divide-y divide-rule border-y border-rule">
          {shown.map((story) => {
            const a = story.article
            return (
              <li key={a._id} className={cx('flex items-center gap-4 py-3.5', !story.published && 'opacity-70')}>
                <Link href={`/admin/stories/${encodeURIComponent(a._id)}`} className="relative hidden h-[54px] w-24 shrink-0 overflow-hidden rounded-[2px] bg-rule sm:block" tabIndex={-1} aria-hidden="true">
                  <Image src={a.heroImage.url} alt="" fill sizes="96px" className="object-cover" />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="kicker text-ink-soft">{SECTION_LABELS[a.section]}</span>
                    {badges(story)}
                  </div>
                  <Link href={`/admin/stories/${encodeURIComponent(a._id)}`} className="mt-1 block truncate text-[17px] font-medium leading-snug hover:underline hover:underline-offset-4">
                    {a.title}
                  </Link>
                  <p className="meta mt-0.5 text-ink-soft">
                    {formatDateTime(a.publishedAt)} · {a.author.name}
                  </p>
                </div>
                <div className="hidden shrink-0 items-center gap-1 md:flex">
                  <Link href={`/admin/stories/${encodeURIComponent(a._id)}`} className="rounded-[2px] px-3 py-2 text-[15px] hover:bg-paper-raised">
                    Edit
                  </Link>
                  {story.published && (
                    <a href={`/${a.section}/${a.slug}`} target="_blank" rel="noreferrer" className="rounded-[2px] px-3 py-2 text-[15px] text-ink-soft hover:bg-paper-raised hover:text-ink">
                      View ↗
                    </a>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
