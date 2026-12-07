import type { Metadata } from 'next'
import { Suspense } from 'react'
import { pageMetadata } from '@/lib/seo'
import { SearchPage } from '@/components/search/SearchPage'

export const metadata: Metadata = {
  ...pageMetadata({ title: 'Search', description: 'Search RBAC News headlines, deks and tags.', path: '/search' }),
  robots: { index: false, follow: false },
}

export default function Search() {
  return (
    <div className="site-container py-10 md:py-14">
      {/* The query is read in the browser, so the page itself stays static. */}
      <Suspense fallback={<p className="meta text-ink-soft">Loading search…</p>}>
        <SearchPage />
      </Suspense>
    </div>
  )
}
