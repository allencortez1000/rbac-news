'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { groupBySection, useSearchIndex } from '@/components/site/useSearchIndex'
import { Timestamp } from '@/components/ui/Timestamp'
import { SECTION_LABELS } from '@/lib/sections'

/** Full-page search over /search-index.json. The query lives in ?q= so results can be shared. */
export function SearchPage() {
  const searchParams = useSearchParams()
  const [query, setQuery] = useState(searchParams.get('q') ?? '')
  const { ready, search } = useSearchIndex(true)

  useEffect(() => {
    const url = new URL(window.location.href)
    if (query) url.searchParams.set('q', query)
    else url.searchParams.delete('q')
    window.history.replaceState(null, '', url.toString())
  }, [query])

  const results = ready ? search(query, 40) : []
  const groups = groupBySection(results)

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
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
          placeholder="Try “Mindoro”, “DepEd” or “MPBL”"
          className="mt-2 h-14 w-full border-b-2 border-ink bg-transparent text-[22px] text-ink !outline-none placeholder:text-ink-soft/70 focus-visible:border-rbac-red"
        />
      </form>
      <p className="meta mt-3 text-ink-soft" aria-live="polite">
        {ready ? (query ? `${results.length} ${results.length === 1 ? 'result' : 'results'} for “${query}”` : 'Latest stories') : 'Loading index…'}
      </p>
      <div className="mt-8 space-y-10">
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
    </>
  )
}
