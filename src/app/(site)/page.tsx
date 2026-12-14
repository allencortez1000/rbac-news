import type { Metadata } from 'next'
import { AdvertiseBand } from '@/components/home/AdvertiseBand'
import { DocumentariesBand } from '@/components/home/DocumentariesBand'
import { selectHomeStories, selectTicker } from '@/components/home/homeStories'
import { LiveBand } from '@/components/home/LiveBand'
import { LiveHero } from '@/components/home/LiveHero'
import { NewsletterBand } from '@/components/home/NewsletterBand'
import { SectionShowcase } from '@/components/home/SectionShowcase'
import { TodayStrip } from '@/components/home/TodayStrip'
import { TopFive } from '@/components/home/TopFive'
import { JsonLd } from '@/components/site/StructuredData'
import { getArticleSummaries, getLiveStatus, getOnAir, getSiteSettings } from '@/lib/content'
import { currentTime } from '@/lib/now'
import { nextAiring } from '@/lib/schedule'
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

/** Where past broadcasts are: the Facebook page first (RBAC streams there first), else YouTube. */
function replaysOn(socials: { platform: string; url: string }[], youtubeChannel: string): { url: string; platform: 'facebook' | 'youtube' } | null {
  const facebook = socials.find((s) => s.platform.toLowerCase() === 'facebook')?.url
  if (facebook) return { url: facebook, platform: 'facebook' }
  const youtube = socials.find((s) => s.platform.toLowerCase() === 'youtube')?.url || youtubeChannel
  return youtube ? { url: youtube, platform: 'youtube' } : null
}

export default async function HomePage() {
  const [articles, live, { onAir, next }, site] = await Promise.all([getArticleSummaries(), getLiveStatus(), getOnAir(), getSiteSettings()])
  const now = currentTime()
  // The show the admin features takes the Up next card while no programme is on air (the head's review, R9).
  const featured = !onAir && live.nextProgram ? nextAiring(live.nextProgram, now) : null
  const upNext = featured ?? next
  const stories = selectHomeStories(articles, now)
  const topStories = stories ? stories.today.items : []
  return (
    <>
      <h1 className="sr-only">RBAC News: the latest stories</h1>
      <LiveHero
        channelId={live.youtubeChannelId || null}
        ticker={selectTicker(articles, site.ticker?.labels)}
        seasonal={live.seasonal}
        liveSetByHand={live.isLive}
      />
      {stories && <TodayStrip strip={stories.today} now={now} />}
      {/* The radio band appears once there is a programme on air, featured or next. */}
      {(onAir || upNext) && (
        <LiveBand
          live={live}
          onAir={onAir}
          next={upNext}
          featured={Boolean(featured)}
          thumbnail={(onAir ?? upNext)?.program.coverArt?.url ?? '/media/on-air.jpg'}
          text={site.promise}
          watchYouTube={false}
          replays={replaysOn(site.socials, live.youtubeUrl)}
        />
      )}
      {stories?.sections.map((block) => (
        <SectionShowcase key={block.section} {...block} />
      ))}
      {stories && stories.latest.length > 0 && (
        <TopFive items={stories.latest} id="latest-title" title="Latest news" label="Latest" intro={site.promise} href="/news" />
      )}
      {stories && stories.documentaries.length > 0 && <DocumentariesBand items={stories.documentaries} />}
      <AdvertiseBand site={site} />
      <NewsletterBand />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: stories?.today.allToday ? '5 things today' : 'Top stories',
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
