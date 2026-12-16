'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Pager, pageFromAddress, scrollToList, writePageToAddress } from '@/components/ui/Pager'
import { groupBySection, useSearchIndex } from '@/components/site/useSearchIndex'
import { Timestamp } from '@/components/ui/Timestamp'
import { SECTION_LABELS } from '@/lib/sections'

/** Results on one page of the search; the rest are on the next pages. */
const PER_PAGE = 10
const MOST_RESULTS = 100

/** Full-page search over /search-index.json. The query (?q=) and the page (?page=) live in the address so results can be shared. */
export function SearchPage() {
  const searchParams = useSearchParams()
  const [query, setQuery] = useState(searchParams?.get('q') ?? '')
  const { ready, search } = useSearchIndex(true)
  const [page, setPage] = useState(pageFromAddress)
  const top = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const url = new URL(window.location.href)
    if (query) url.searchParams.set('q', query)
    else url.searchParams.delete('q')
    window.history.replaceState(window.history.state, '', url.toString())
  }, [query])

  const results = ready ? search(query, MOST_RESULTS) : []
  const pages = Math.ceil(results.length / PER_PAGE)
  const shownPage = Math.max(1, Math.min(page, pages))
  const groups = groupBySection(results.slice((shownPage - 1) * PER_PAGE, shownPage * PER_PAGE))
  const goTo = (n: number) => {
    setPage(n)
    writePageToAddress(n)
    scrollToList(top.current)
  }

  return (
    <>
      <h1 className="headline text-[44px] leading-[0.95] text-ink md:text-[88px]">Search</h1>
      <form role="search" onSubmit={(e) => e.preventDefault()} className="mt-8 max-w-2xl">
        <label htmlFor="search-q" className="kicker text-ink-soft">
          Search news, shows and stories
        </label>
        <input
          id="search-q"
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            // A new search starts on its first page.
            setPage(1)
            writePageToAddress(1)
          }}
          autoFocus
          placeholder="Try “Mindoro”, “DepEd” or “MPBL”"
          className="mt-2 h-14 w-full border-b-2 border-ink bg-transparent text-[22px] text-ink !outline-none placeholder:text-ink-soft/70 focus-visible:border-rbac-red"
        />
      </form>
      <p className="meta mt-3 text-ink-soft" aria-live="polite">
        {ready
          ? `${query ? `${results.length} ${results.length === 1 ? 'result' : 'results'} for “${query}”` : 'Latest stories'}${pages > 1 ? ` · page ${shownPage} of ${pages}` : ''}`
          : 'Loading index…'}
      </p>
      <div ref={top} className="mt-8 space-y-10 scroll-mt-24">
        {groups.map((group) => (
          <section key={group.section} aria-labelledby={`sr-${group.section}`}>
            <h2 id={`sr-${group.section}`} className="kicker border-b border-rule pb-2 text-ink-soft">
              {SECTION_LABELS[group.section]}
            </h2>
            <ul className="divide-y divide-rule">
              {group.items.map((item) => (
                <li key={item.id} className="py-4">
                  <p className="kicker text-ink-soft">{item.kicker}</p>
                  <Link href={item.href} className="headline mt-1 block text-[24px] leading-tight text-ink md:text-[28px]">
                    <span className="underline-draw">{item.title}</span>
                  </Link>
                  <p className="dek mt-1 text-[15px]">{item.dek}</p>
                  <p className="meta mt-1 text-ink-soft">
                    By {item.author} · <Timestamp iso={item.publishedAt} />
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {ready && query && results.length === 0 && <p className="text-ink-soft">No stories match. Try a shorter word or a place name.</p>}
      </div>
      <Pager page={shownPage} pages={pages} onPage={goTo} label="Pages of results" className="mt-12" />
    </>
  )
}
