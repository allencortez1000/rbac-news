// The admin's list of stories, one page at a time: 10 stories a page unless the admin picks more.
// No imports: the tests load this file as it is.

/** How many stories a page can show; the first is the default. */
export const PER_PAGE_CHOICES = [10, 20, 50, 100] as const

/** The cookie that keeps the admin's choice for the next visit (set in the browser, read by the page). */
export const PER_PAGE_COOKIE = 'rbac_admin_per_page'

/** The first value that is one of the choices (the address's, then the cookie's), or the default. */
export function perPage(...values: (string | undefined)[]): number {
  for (const value of values) {
    const n = Number(value)
    if ((PER_PAGE_CHOICES as readonly number[]).includes(n)) return n
  }
  return PER_PAGE_CHOICES[0]
}

export interface Page<T> {
  /** This page's number, from 1 to `pages`: an asked page past the end is the last one. */
  page: number
  pages: number
  /** The places of this page's first and last items in the whole list, from 1. */
  from: number
  to: number
  items: T[]
}

/** The asked page of the list (a page number as the address gives it: missing or wrong is page 1). */
export function paginate<T>(list: readonly T[], asked: string | undefined, per: number): Page<T> {
  const pages = Math.max(1, Math.ceil(list.length / per))
  const n = Math.trunc(Number(asked))
  const page = Number.isFinite(n) ? Math.min(Math.max(n, 1), pages) : 1
  const start = (page - 1) * per
  const items = list.slice(start, start + per)
  return { page, pages, from: start + 1, to: start + items.length, items }
}

/**
 * The page numbers to link to: the first, the last, and those next to this one. null stands for
 * the pages left out ("…"); a single page left out is shown instead, as "…" would take its place.
 */
export function pageLinks(page: number, pages: number): (number | null)[] {
  const kept = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)
  const links: (number | null)[] = []
  let previous = 0
  for (const n of kept) {
    if (n - previous === 2) links.push(n - 1)
    else if (n - previous > 2) links.push(null)
    links.push(n)
    previous = n
  }
  return links
}
