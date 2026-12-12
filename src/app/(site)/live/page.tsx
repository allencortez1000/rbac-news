import type { Metadata } from 'next'
import Link from 'next/link'
import { OnAirWidget } from '@/components/shows/OnAirWidget'
import { breadcrumbJsonLd, ogImageUrl } from '@/lib/seo'
import { youtubeId } from '@/components/article/youtube'
import { LiveBlog } from '@/components/live/LiveBlog'
import { LiveStage } from '@/components/live/LiveStage'
import { ScheduleTable } from '@/components/shows/ScheduleTable'
import { JsonLd } from '@/components/site/StructuredData'
import { getAllArticles, getLiveStatus, getOnAir, getProgramSummaries, getSiteSettings } from '@/lib/content'
import { SITE_NAME, SITE_URL, absoluteUrl } from '@/lib/site'

const TITLE = 'Live'
const DESCRIPTION = 'Watch RBAC News live. The stream appears here whenever the channel is live on YouTube.'
const SHARE_IMAGE = ogImageUrl({ title: TITLE })

/** Updates of the running live story shown next to the player. */
const SIDEBAR_UPDATES = 4

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/live' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: '/live',
    siteName: SITE_NAME,
    locale: 'en_PH',
    images: [{ url: SHARE_IMAGE, width: 1200, height: 630, alt: TITLE }],
    type: 'website',
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: [SHARE_IMAGE] },
}

/**
 * Watch live. The station's picture until the YouTube channel goes live; then the stream itself,
 * by itself and at theatre size (LiveStage). The radio schedule follows when there is one.
 */
export default async function LivePage() {
  const [live, { onAir, next }, programs, articles, site] = await Promise.all([getLiveStatus(), getOnAir(), getProgramSummaries(), getAllArticles(), getSiteSettings()])
  const liveStory = articles.find((a) => a.type === 'liveblog')
  // A YouTube live set in the admin plays at once; a Facebook one is found by the stage itself.
  const videoId = live.platform === 'youtube' ? youtubeId(live.youtubeUrl) : null
  const channelId = live.youtubeChannelId || null
  const hasAside = Boolean(onAir || next || liveStory)

  return (
    <div className="bg-night text-white" data-surface="night">
      <LiveStage
        channelId={channelId}
        youtubeUrl={live.youtubeUrl}
        text={site.promise}
        forced={videoId ? { videoId, title: live.title || 'RBAC News Live' } : null}
        aside={
          hasAside ? (
            <aside aria-label="On air and live updates">
              <OnAirWidget onAir={onAir} next={next} compact />
              {liveStory && (
                <div className="mt-8 border-t border-night-rule pt-4">
                  <h2 className="kicker text-night-soft">Live updates</h2>
                  <div className="mt-2 [&_.prose-editorial]:text-[16px] [&_.prose-editorial]:text-white/85 [&_h3]:text-white [&_.text-ink]:text-white [&_.text-ink-soft]:text-night-soft">
                    <p className="headline mt-2 text-[22px] leading-tight">
                      <Link href={`/${liveStory.section}/${liveStory.slug}`} className="underline-draw">
                        {liveStory.title}
                      </Link>
                    </p>
                    <LiveBlog slug={liveStory.slug} initial={(liveStory.liveUpdates ?? []).slice(0, SIDEBAR_UPDATES)} tone="dark" />
                  </div>
                </div>
              )}
            </aside>
          ) : null
        }
      />
      {programs.length > 0 && (
        <div className="site-container pb-14">
          <section aria-labelledby="schedule-title" className="border-t border-night-rule pt-8">
            <div className="flex items-end justify-between">
              <h2 id="schedule-title" className="headline text-[36px] leading-none md:text-[56px]">
                This week on RBAC News
              </h2>
              <Link href="/shows" className="meta text-night-soft hover:text-white">
                All programs →
              </Link>
            </div>
            <div className="mt-6">
              <ScheduleTable programs={programs} tone="dark" live={live.isLive} />
            </div>
            <p className="meta mt-4 text-night-soft">All times Philippine Standard Time (Asia/Manila), as announced by each programme.</p>
          </section>
        </div>
      )}
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BroadcastEvent',
          name: live.title,
          isLiveBroadcast: live.isLive,
          startDate: next?.startsAt,
          videoFormat: 'HD',
          url: absoluteUrl('/live'),
          publishedOn: {
            '@type': 'BroadcastService',
            name: SITE_NAME,
            broadcaster: { '@type': 'Organization', '@id': `${SITE_URL}/#organization` },
          },
          sameAs: live.youtubeUrl,
        }}
      />
      <JsonLd
        data={breadcrumbJsonLd([{ name: TITLE, path: '/live' },
        ])}
      />
    </div>
  )
}
