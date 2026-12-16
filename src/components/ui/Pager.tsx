'use client'

import { cx } from '@/lib/cx'

/**
 * The pages of a list: Previous, the page numbers (the first, the last and those around the current
 * one, with "…" between), Next. A list shows one page at a time, so a reader never has to scroll
 * through everything to reach an older story. It shows under every list that has something in it,
 * even a list of one page (Previous and Next then greyed out); `pages` is 0 for an empty list.
 */
export function Pager({ page, pages, onPage, label = 'Pages', tone = 'light', className }: {
  page: number
  pages: number
  onPage: (page: number) => void
  label?: string
  tone?: 'light' | 'dark'
  className?: string
}) {
  if (pages < 1) return null
  const dark = tone === 'dark'
  const base = 'mono inline-flex min-h-11 min-w-11 items-center justify-center rounded-[2px] border px-3 text-[13px] transition-colors disabled:cursor-not-allowed disabled:opacity-40'
  const idle = dark ? 'border-night-rule text-white hover:border-white' : 'border-field text-ink hover:border-ink'
  const current = dark ? 'border-white bg-white text-night' : 'border-ink bg-ink text-on-ink'
  return (
    <nav aria-label={label} className={cx('flex flex-wrap items-center justify-center gap-2', className)}>
      <button type="button" className={cx(base, idle)} disabled={page <= 1} onClick={() => onPage(page - 1)}>
        ← Previous
      </button>
      {pageNumbers(page, pages).map((n, i) =>
        n === null ? (
          <span key={`gap-${i}`} className={cx('mono px-1 text-[13px]', dark ? 'text-night-soft' : 'text-ink-soft')} aria-hidden="true">
            …
          </span>
        ) : (
          <button
            key={n}
            type="button"
            aria-label={`Page ${n}`}
            aria-current={n === page ? 'page' : undefined}
            className={cx(base, n === page ? current : idle)}
            onClick={() => n !== page && onPage(n)}
          >
            {n}
          </button>
        ),
      )}
      <button type="button" className={cx(base, idle)} disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next →
      </button>
    </nav>
  )
}

/** 1 … 4 5 6 … 20: the first and last pages, and one on each side of the current page. */
export function pageNumbers(page: number, pages: number): (number | null)[] {
  const wanted = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages))
  const sorted = [...wanted].sort((a, b) => a - b)
  const out: (number | null)[] = []
  sorted.forEach((n, i) => {
    if (i > 0) {
      const gap = n - sorted[i - 1]
      if (gap === 2) out.push(n - 1)
      else if (gap > 2) out.push(null)
    }
    out.push(n)
  })
  return out
}

/** The page asked for in the address (?page=), within 1..pages. */
export function pageFromAddress(param = 'page'): number {
  if (typeof window === 'undefined') return 1
  const n = Number(new URLSearchParams(window.location.search).get(param))
  return Number.isInteger(n) && n > 1 ? n : 1
}

/** Puts the page in the address (?page=), so a reload or a shared link opens the same page. */
export function writePageToAddress(page: number, param = 'page') {
  const url = new URL(window.location.href)
  if (page > 1) url.searchParams.set(param, String(page))
  else url.searchParams.delete(param)
  window.history.replaceState(window.history.state, '', url.toString())
}

/** Brings the top of a list back into view after its page changes. */
export function scrollToList(element: HTMLElement | null) {
  if (!element) return
  const top = element.getBoundingClientRect().top + window.scrollY - 96
  if (window.scrollY > top) window.scrollTo({ top, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}
