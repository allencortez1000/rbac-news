'use client'

import { useEffect, useState } from 'react'
import { StoryCard } from '@/components/cards/StoryCard'
import { Reveal } from '@/components/motion/Reveal'
import { ArrowButton } from '@/components/ui/ArrowButton'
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

/** A grid of story cards with tag filters and "Load more", paging through /api/articles. */
export function SectionFeed({ section, tag, author, initial, total: initialTotal, tags = [], pageSize = 9, skip = 0, columns = 3 }: SectionFeedProps) {
  const [activeTag, setActiveTag] = useState<string | null>(tag ?? null)
  const [items, setItems] = useState(initial)
  const [total, setTotal] = useState(initialTotal)
  const [loading, setLoading] = useState(false)

  const pageUrl = (offset: number, tagSlug: string | null) => {
    const params = new URLSearchParams()
    if (section) params.set('section', section)
    if (tagSlug) params.set('tag', tagSlug)
    if (author) params.set('author', author)
    params.set('offset', String(offset))
    params.set('limit', String(pageSize))
    return `/api/articles?${params.toString()}`
  }

  async function selectTag(next: string | null) {
    setActiveTag(next)
    setLoading(true)
    try {
      // A filtered list starts from the top; the unfiltered one leaves out the lead story again.
      const response = await fetch(pageUrl(next ? 0 : skip, next))
      const data = (await response.json()) as { items: ArticleSummary[]; total: number }
      setItems(data.items)
      setTotal(data.total)
      const url = new URL(window.location.href)
      if (next) url.searchParams.set('tag', next)
      else url.searchParams.delete('tag')
      window.history.replaceState(null, '', url.toString())
    } finally {
      setLoading(false)
    }
  }

  async function loadMore() {
    setLoading(true)
    try {
      const response = await fetch(pageUrl((activeTag ? 0 : skip) + items.length, activeTag))
      const data = (await response.json()) as { items: ArticleSummary[]; total: number }
      setItems((current) => [...current, ...data.items.filter((article) => !current.some((c) => c._id === article._id))])
      setTotal(data.total)
    } finally {
      setLoading(false)
    }
  }

  // A shared link such as /news?tag=weather opens with that filter applied. Only on arrival:
  // later changes to the URL come from this component.
  useEffect(() => {
    if (tag) return
    const fromUrl = new URLSearchParams(window.location.search).get('tag')
    if (fromUrl && tags.some((t) => t.slug === fromUrl)) selectTag(fromUrl)
  }, [])

  const shown = items.length + (activeTag ? 0 : skip)

  return (
    <div>
      {tags.length > 0 && !tag && (
        <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filter by tag">
          <button
            type="button"
            onClick={() => selectTag(null)}
            aria-pressed={!activeTag}
            className={cx(FILTER_BUTTON, activeTag ? 'border-field text-ink hover:bg-paper-raised' : 'border-ink bg-ink text-on-ink')}
          >
            All
          </button>
          {tags.map((t) => (
            <button
              key={t.slug}
              type="button"
              onClick={() => selectTag(t.slug)}
              aria-pressed={activeTag === t.slug}
              className={cx(FILTER_BUTTON, activeTag === t.slug ? 'border-ink bg-ink text-on-ink' : 'border-field text-ink hover:bg-paper-raised')}
            >
              {t.name}
            </button>
          ))}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {loading ? 'Loading stories' : `${items.length} stories shown`}
      </p>
      {items.length === 0 && !loading && <p className="py-10 text-ink-soft">No stories yet.</p>}
      <ul className={cx('grid grid-cols-1 border-l border-t border-rule sm:grid-cols-2', columns === 3 && 'lg:grid-cols-3')}>
        {items.map((article, i) => (
          <Reveal key={article._id} as="li" index={i % 3} className="border-b border-r border-rule p-5">
            <StoryCard article={article} variant="lead" />
          </Reveal>
        ))}
      </ul>
      {shown < total && (
        <div className="mt-12 flex justify-center">
          <ArrowButton onClick={loadMore} disabled={loading} variant="dark">
            {loading ? 'Loading…' : 'Load more stories'}
          </ArrowButton>
        </div>
      )}
    </div>
  )
}
