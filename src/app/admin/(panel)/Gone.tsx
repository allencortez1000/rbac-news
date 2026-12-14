import Link from 'next/link'

/**
 * The admin page of a story, a show or a video that is not there: deleted, from this page (the
 * window over the page stays up meanwhile, while the list opens) or from another tab, or a wrong
 * address. Calmer than the site's 404.
 */
export function Gone({ what, list, listName }: { what: string; list: string; listName: string }) {
  return (
    <>
      <Link href={list} className="kicker text-ink-soft hover:text-ink">
        ← {listName}
      </Link>
      <h1 className="headline mt-3 max-w-[24ch] text-[34px] leading-[1.02] md:text-[44px]">This {what} is not here</h1>
      <p className="mt-3 max-w-[62ch] text-[16px] leading-snug text-ink-soft">It may have been deleted, here or from another tab.</p>
    </>
  )
}
