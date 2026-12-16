'use client'

import { useEffect } from 'react'
import { ArrowButton } from '@/components/ui/ArrowButton'

/**
 * A page of the site that could not be made, for instance while the database does not answer: the
 * site's own page, with its header and footer, instead of the browser's bare "Application error".
 * "Try again" makes the page again; the code under it is the one in the host's logs.
 */
export default function SiteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])
  return (
    <div className="site-container py-16 md:py-24">
      <p className="kicker marker text-ink">Error</p>
      <h1 className="headline mt-3 text-[48px] leading-[0.95] text-ink md:text-[96px]">We lost the signal</h1>
      <p className="dek mt-5 max-w-lg">This page could not load just now. It is usually back in a moment: try again, or start from the front page.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <ArrowButton variant="dark" onClick={() => reset()}>
          Try again
        </ArrowButton>
        <ArrowButton href="/" variant="white">
          Back to the front page
        </ArrowButton>
      </div>
      {error.digest && <p className="kicker mt-10 text-ink-soft">Code {error.digest}</p>}
    </div>
  )
}
