'use client'

import Link from 'next/link'
import { useEffect } from 'react'

/**
 * An admin page that could not be made, for instance while the database does not answer: said in
 * the admin's own words, inside its header, with a way to try again. Nothing was changed by it.
 */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <>
      <Link href="/admin" className="kicker text-ink-soft hover:text-ink">
        ← Stories
      </Link>
      <h1 className="headline mt-3 max-w-[24ch] text-[34px] leading-[1.02] md:text-[44px]">This page could not load</h1>
      <p className="mt-3 max-w-[62ch] text-[16px] leading-snug text-ink-soft">
        The database may not be answering just now. Nothing was changed. Try again in a moment; if it keeps happening, send the code below to whoever looks after the site.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="mt-6 inline-flex h-11 items-center rounded-[2px] bg-ink px-5 text-[15px] font-medium text-white transition-opacity hover:opacity-90"
      >
        Try again
      </button>
      {error.digest && <p className="kicker mt-8 text-ink-soft">Code {error.digest}</p>}
    </>
  )
}
