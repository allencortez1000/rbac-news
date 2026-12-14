// The admin's list of stories: what its address asks for (a search, a section, on the site,
// scheduled or hidden, a placement, a time, an order), the stories that answer it, and the
// addresses of its other views. No imports: the tests load this file as it is.

export const STATUSES = { live: 'On the site', scheduled: 'Scheduled', hidden: 'Hidden' } as const
export type Status = keyof typeof STATUSES

/** The places a story can be given on the site, as the story's form names them. */
export const PLACEMENTS = { featured: 'The Big Story', top5: '5 things today', breaking: 'Breaking', documentary: 'Documentary' } as const
export type Placement = keyof typeof PLACEMENTS

export const TIMES = { day: 'Past 24 hours', week: 'Past 7 days', month: 'Past 30 days' } as const
export type Time = keyof typeof TIMES
const TIME_SPANS: Record<Time, number> = { day: 1, week: 7, month: 30 }

export const SORTS = { newest: 'Newest first', oldest: 'Oldest first', title: 'Headline A–Z', edited: 'Last edited here' } as const
export type Sort = keyof typeof SORTS

export interface ListQuery {
  q: string
  /** A section, or '' for all. */
  section: string
  status: Status | ''
  place: Placement | ''
  when: Time | ''
  sort: Sort
}

export const EVERY_STORY: ListQuery = { q: '', section: '', status: '', place: '', when: '', sort: 'newest' }

/** What the list filters and orders stories by. */
export interface ListedStory {
  article: { title: string; kicker: string; dek: string; slug: string; section: string; publishedAt: string } & Record<Placement, boolean>
  published: boolean
  /** "scheduled" while it waits to go out by itself (see scheduled.ts). */
  schedule?: string | null
  savedAt: string | null
}

/** The tab a story is listed under: on the site, waiting to go out, or hidden. */
export const statusOf = (story: Pick<ListedStory, 'published' | 'schedule'>): Status =>
  story.published ? 'live' : story.schedule === 'scheduled' ? 'scheduled' : 'hidden'

const isKey = <T extends object>(choices: T, value: string | undefined): value is Extract<keyof T, string> =>
  value !== undefined && Object.hasOwn(choices, value)

/** The query in the list's address; anything it does not know is left out. */
export function readListQuery(
  params: { q?: string; section?: string; status?: string; place?: string; when?: string; sort?: string },
  sections: readonly string[],
): ListQuery {
  return {
    q: (params.q ?? '').trim().slice(0, 200),
    section: params.section && sections.includes(params.section) ? params.section : '',
    status: isKey(STATUSES, params.status) ? params.status : '',
    place: isKey(PLACEMENTS, params.place) ? params.place : '',
    when: isKey(TIMES, params.when) ? params.when : '',
    sort: isKey(SORTS, params.sort) ? params.sort : 'newest',
  }
}

/** True when the query narrows the list (its order does not). */
export const isFiltered = (query: ListQuery) => Boolean(query.q || query.section || query.status || query.place || query.when)

/**
 * The stories the query asks for, in no particular order. With `except: 'status'`, those it asks
 * for whether on the site or hidden (to count both).
 */
export function filterStories<T extends ListedStory>(stories: readonly T[], query: ListQuery, now: Date, except?: 'status'): T[] {
  const words = query.q.toLowerCase()
  const since = query.when ? now.getTime() - TIME_SPANS[query.when] * 86_400_000 : null
  return stories.filter((s) => {
    const a = s.article
    if (query.section && a.section !== query.section) return false
    if (except !== 'status' && query.status && statusOf(s) !== query.status) return false
    if (query.place && !a[query.place]) return false
    if (since !== null && !(Date.parse(a.publishedAt) >= since)) return false
    return !words || `${a.title} ${a.kicker} ${a.dek} ${a.slug}`.toLowerCase().includes(words)
  })
}

const time = (iso: string | null) => (iso ? Date.parse(iso) || 0 : 0)

/** The stories in the asked order; ties go newest first. */
export function sortStories<T extends ListedStory>(stories: readonly T[], sort: Sort): T[] {
  const newest = (a: T, b: T) => time(b.article.publishedAt) - time(a.article.publishedAt)
  const order: Record<Sort, (a: T, b: T) => number> = {
    newest,
    oldest: (a, b) => -newest(a, b),
    title: (a, b) => a.article.title.localeCompare(b.article.title, 'en', { sensitivity: 'base', numeric: true, ignorePunctuation: true }) || newest(a, b),
    edited: (a, b) => time(b.savedAt) - time(a.savedAt) || newest(a, b),
  }
  return [...stories].sort(order[sort])
}

/** The list's address for the query, changed by `change`; `per` and `page` (from 2) are added when given. */
export function listHref(query: ListQuery, change: Partial<ListQuery> = {}, view: { per?: number; page?: number } = {}): string {
  const next = { ...query, ...change }
  const params = new URLSearchParams()
  if (next.q) params.set('q', next.q)
  for (const name of ['section', 'status', 'place', 'when'] as const) if (next[name]) params.set(name, next[name])
  if (next.sort !== 'newest') params.set('sort', next.sort)
  if (view.per) params.set('per', String(view.per))
  if (view.page && view.page > 1) params.set('page', String(view.page))
  const search = params.toString()
  return search ? `/admin?${search}` : '/admin'
}

/** The notices the list shows once, after something was done; they are not part of a view. */
export const NOTICES = ['saved', 'deleted', 'copied', 'problem', 'did', 'story'] as const

/**
 * Where an action taken on the list goes back to: the view it was taken from (only an address of
 * the list itself is accepted), with the action's notice instead of any earlier one.
 */
export function backToList(back: unknown, notice: Record<string, string>): string {
  const address = typeof back === 'string' && (back === '/admin' || back.startsWith('/admin?')) ? back : '/admin'
  const url = new URL(address, 'http://admin.invalid')
  for (const name of NOTICES) url.searchParams.delete(name)
  for (const [name, value] of Object.entries(notice)) url.searchParams.set(name, value)
  return `${url.pathname}${url.search}`
}
