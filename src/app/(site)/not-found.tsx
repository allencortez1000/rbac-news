import type { Metadata } from 'next'
import { StoryCard } from '@/components/cards/StoryCard'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { getArticles } from '@/lib/content'
import { SITE_NAME } from '@/lib/site'

const DESCRIPTION =
  'News, entertainment and sports from Zambales, Bataan and the Philippines, plus live online radio from Rabino Broadcasting and Advertising Corporation.'

export const metadata: Metadata = {
  title: { absolute: SITE_NAME },
  description: DESCRIPTION,
  alternates: { types: { 'application/rss+xml': '/feed.xml' } },
  openGraph: {
    title: SITE_NAME,
    description: DESCRIPTION,
    siteName: SITE_NAME,
    locale: 'en_PH',
    type: 'website',
    images: [{ url: '/brand/og-default.png', width: 1200, height: 630, alt: SITE_NAME }],
  },
}

export default async function NotFound() {
  const { items: latest } = await getArticles({ limit: 3 })
  return (
    <div className="site-container py-16 md:py-24">
      <p className="kicker marker text-ink">404</p>
      <h1 className="headline mt-3 text-[48px] leading-[0.95] text-ink md:text-[96px]">This page is off air.</h1>
      <p className="dek mt-5 max-w-lg">The link may be old, or the story may have moved. Try the search, or start with the latest stories below.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <ArrowButton href="/" variant="dark">
          Back to the front page
        </ArrowButton>
        <ArrowButton href="/search" variant="white">
          Search
        </ArrowButton>
      </div>
      <ul className="mt-14 grid grid-cols-1 gap-8 border-t border-rule pt-8 md:grid-cols-3 md:gap-6">
        {latest.map((article) => (
          <li key={article._id}>
            <StoryCard article={article} />
          </li>
        ))}
      </ul>
    </div>
  )
}
