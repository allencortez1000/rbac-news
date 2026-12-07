import type { Metadata } from 'next'
import { AdvertiseBand } from '@/components/home/AdvertiseBand'
import { BigStory } from '@/components/home/BigStory'
import { DocumentariesBand } from '@/components/home/DocumentariesBand'
import { selectHomeStories } from '@/components/home/homeStories'
import { LiveBand } from '@/components/home/LiveBand'
import { NewsletterBand } from '@/components/home/NewsletterBand'
import { SectionShowcase } from '@/components/home/SectionShowcase'
import { TopFive } from '@/components/home/TopFive'
import { JsonLd } from '@/components/site/StructuredData'
import { getArticleSummaries, getLiveStatus, getOnAir } from '@/lib/content'
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, absoluteUrl } from '@/lib/site'

const OG_IMAGE = '/brand/og-default.png'

export const metadata: Metadata = {
  title: { absolute: SITE_TITLE },
  description: SITE_DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: '/',
    siteName: SITE_NAME,
    locale: 'en_PH',
    type: 'website',
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: SITE_TITLE }],
  },
  twitter: { card: 'summary_large_image', title: SITE_TITLE, description: SITE_DESCRIPTION, images: [OG_IMAGE] },
}

export default async function HomePage() {
  const [articles, live, { onAir, next }] = await Promise.all([getArticleSummaries(), getLiveStatus(), getOnAir()])
  const stories = selectHomeStories(articles)
  const topStories = stories ? [stories.bigStory, ...stories.cells, ...stories.topFive] : []
  return (
    <>
      <h1 className="sr-only">RBAC News: the latest stories</h1>
      {stories && <BigStory story={stories.bigStory} cells={stories.cells} />}
      {/* The content model has no still of the stream yet, so the band draws its broadcast mast. */}
      <LiveBand live={live} onAir={onAir} next={next} thumbnail={null} />
      {stories && stories.topFive.length > 0 && <TopFive items={stories.topFive} />}
      {stories?.sections.map((block) => (
        <SectionShowcase key={block.section} {...block} />
      ))}
      {stories && <DocumentariesBand items={stories.documentaries} />}
      <AdvertiseBand />
      <NewsletterBand />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'Top stories',
          itemListElement: topStories.map((article, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: absoluteUrl(`/${article.section}/${article.slug}`),
            name: article.title,
          })),
        }}
      />
    </>
  )
}
