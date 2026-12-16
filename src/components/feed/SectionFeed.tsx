'use client'

import { useEffect, useRef, useState } from 'react'
import { StoryCard } from '@/components/cards/StoryCard'
import { Reveal } from '@/components/motion/Reveal'
import { Pager, pageFromAddress, scrollToList, writePageToAddress } from '@/components/ui/Pager'
import { ALL_STORIES_EVENT } from './allStories'
import { cx } from '@/lib/cx'
import type { ArticleSummary, Section, Tag } from '@/lib/content/types'

export interface SectionFeedProps {
  section?: Section
  /** A fixed tag (topic pages): no filter row, and every page of results keeps the tag. */
  tag?: string
  author?: string
  /** The first page, rendered on the server. */
  initial: ArticleSummary[]
  total: number
  /** Tags offered as filters. */
  tags?: Tag[]
  pageSize?: number
  /** Stories of the unfiltered list already shown above the feed (the lead story). */
  skip?: number
  columns?: 2 | 3
}

const FILTER_BUTTON = 'mono min-h-11 rounded-[2px] border px-3 text-[12px] uppercase tracking-[0.1em] transition-colors'

/**
 * A grid of story cards with tag filters, one page at a time (Previous, 1 2 3, Next), paging through
 * /api/articles. The page and the tag are kept in the address (?page=, ?tag=).
 */
export function SectionFeed({ section, tag, author, initial, total: initialTotal, tags = [], pageSize = 9, skip = 0, columns = 3 }: SectionFeedProps) {
  const [activeTag, setActiveTag] = useState<string | null>(tag ?? null)
  const [items, setItems] = useState(initial)
  const [total, setTotal] = useState(initialTotal)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const top = useRef<HTMLDivElement>(null)

  // The lead story above the feed is left out of the unfiltered list only.
  const before = (tagSlug: string | null) => (tagSlug && !tag ? 0 : skip)
  const lastPage = (all: number, tagSlug: string | null) => Math.max(1, Math.ceil((all - before(tagSlug)) / pageSize))
  // The pages show under every list that has stories, even a list of one page.
  const pages = items.length ? lastPage(total, activeTag) : 0

  const pageUrl = (offset: number, tagSlug: string | null) => {
    const params = new URLSearchParams()
    if (section) params.set('section', section)
    if (tagSlug) params.set('tag', tagSlug)
    if (author) params.set('author', author)
    params.set('offset', String(offset))
    params.set('limit', String(pageSize))
    return `/api/articles?${params.toString()}`
  }

  async function show(nextPage: number, tagSlug: string | null, scroll = true) {
    setLoading(true)
    try {
      const response = await fetch(pageUrl(before(tagSlug) + (nextPage - 1) * pageSize, tagSlug))
      const data = (await response.json()) as { items: ArticleSummary[]; total: number }
      // A page past the end (an old link, or stories taken down since): the last page instead.
      if (!data.items.length && nextPage > 1 && nextPage > lastPage(data.total, tagSlug)) return await show(lastPage(data.total, tagSlug), tagSlug, scroll)
      setItems(data.items)
      setTotal(data.total)
      setActiveTag(tagSlug)
      setPage(nextPage)
      const url = new URL(window.location.href)
      if (!tag) {
        if (tagSlug) url.searchParams.set('tag', tagSlug)
        else url.searchParams.delete('tag')
        window.history.replaceState(window.history.state, '', url.toString())
      }
      writePageToAddress(nextPage)
      if (scroll) scrollToList(top.current)
    } finally {
      setLoading(false)
    }
  }

  // A shared link such as /news?tag=weather&page=3 opens on that filter and page. Only on arrival:
  // later changes to the address come from this component.
  useEffect(() => {
    const fromUrl = tag ? null : new URLSearchParams(window.location.search).get('tag')
    const tagSlug = fromUrl && tags.some((t) => t.slug === fromUrl) ? fromUrl : (tag ?? null)
    const startPage = pageFromAddress()
    if (startPage > 1 || tagSlug !== (tag ?? null)) show(startPage, tagSlug, false)
  }, [])

  // "See all" beside the list (the section's Latest, SeeAllStories) brings back its first page, unfiltered.
  useEffect(() => {
    const seeAll = () => {
      if (page !== 1 || activeTag !== (tag ?? null)) show(1, tag ?? null, false)
    }
    window.addEventListener(ALL_STORIES_EVENT, seeAll)
    return () => window.removeEventListener(ALL_STORIES_EVENT, seeAll)
  }, [page, activeTag])

  return (
    <div ref={top}>
      {tags.length > 0 && !tag && (
        <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filter by tag">
          <button
            type="button"
            onClick={() => show(1, null)}
            aria-pressed={!activeTag}
            className={cx(FILTER_BUTTON, activeTag ? 'border-field text-ink hover:bg-paper-raised' : 'border-ink bg-ink text-on-ink')}
          >
            All
          </button>
          {tags.map((t) => (
            <button
              key={t.slug}
              type="button"
              onClick={() => show(1, t.slug)}
              aria-pressed={activeTag === t.slug}
              className={cx(FILTER_BUTTON, activeTag === t.slug ? 'border-ink bg-ink text-on-ink' : 'border-field text-ink hover:bg-paper-raised')}
            >
              {t.name}
            </button>
          ))}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {loading ? 'Loading stories' : `Page ${page} of ${pages}`}
      </p>
      {items.length === 0 && !loading && <p className="py-10 text-ink-soft">No stories yet.</p>}
      <ul aria-busy={loading} className={cx('grid grid-cols-1 border-l border-t border-rule sm:grid-cols-2', columns === 3 && 'lg:grid-cols-3')}>
        {items.map((article, i) => (
          <Reveal key={article._id} as="li" index={i % 3} className="border-b border-r border-rule p-5">
            <StoryCard article={article} variant="lead" />
          </Reveal>
        ))}
      </ul>
      <Pager page={page} pages={pages} onPage={(n) => show(n, activeTag)} label="Pages of stories" className={cx('mt-12', loading && 'pointer-events-none opacity-60')} />
    </div>
  )
}
