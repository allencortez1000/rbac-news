import type { Metadata } from 'next'
import Link from 'next/link'
import { LiteYouTube } from '@/components/article/LiteYouTube'
import { OnAirWidget } from '@/components/shows/OnAirWidget'
import { breadcrumbJsonLd, ogImageUrl } from '@/lib/seo'
import { youtubeId } from '@/components/article/youtube'
import { LiveBlog } from '@/components/live/LiveBlog'
import { ScheduleTable } from '@/components/shows/ScheduleTable'
import { JsonLd } from '@/components/site/StructuredData'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { getAllArticles, getLiveStatus, getOnAir, getProgramSummaries } from '@/lib/content'
import { SITE_NAME, SITE_URL, absoluteUrl } from '@/lib/site'

const TITLE = 'Live'
const DESCRIPTION = "Watch RBAC News live on YouTube, follow live updates and see this week's radio schedule."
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

export default async function LivePage() {
  const [live, { onAir, next }, programs, articles] = await Promise.all([getLiveStatus(), getOnAir(), getProgramSummaries(), getAllArticles()])
  const liveStory = articles.find((a) => a.type === 'liveblog')
  // On air: the stream itself. Off air: the last stream, if its link names a video.
  const videoId = live.isLive ? youtubeId(live.youtubeUrl) : (youtubeId(live.lastStreamUrl) ?? youtubeId(live.youtubeUrl))
  const channelId = live.youtubeChannelId || null

  return (
    <div className="bg-night text-white" data-surface="night">
      <div className="site-container py-10 md:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-night-rule pb-4">
          <h1 className="headline flex items-center gap-4 text-[56px] leading-[0.9] md:text-[120px]">
            {live.isLive && <span className="live-dot" aria-hidden="true" />}
            Live
          </h1>
          <p className="meta text-night-soft">{live.isLive ? `On air · ${live.title}` : 'Offline · replay and schedule below'}</p>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-6">
          <div className="lg:col-span-8">
            {videoId || channelId ? (
              <LiteYouTube videoId={videoId} channelId={channelId} title={live.title || 'RBAC News Live'} autoplay={live.isLive} />
            ) : (
              <div className="grid aspect-video place-items-center border border-night-rule">
                <p className="text-night-soft">Add a YouTube URL or channel ID in Live status to enable the embed.</p>
              </div>
            )}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="headline text-[28px] leading-tight md:text-[36px]">{live.isLive ? live.title || 'RBAC News Live' : 'We are not streaming right now'}</p>
                <p className="mt-1 text-night-soft">
                  {live.isLive ? 'Streaming now. Join the chat on YouTube.' : 'Watch the last stream above, or listen to RBAC Radio while you wait.'}
                </p>
              </div>
              {live.youtubeUrl && (
                <ArrowButton href={live.youtubeUrl} variant="light" external>
                  Open our YouTube channel
                </ArrowButton>
              )}
            </div>
          </div>
          <aside className="lg:col-span-4" aria-label="Live updates">
            <OnAirWidget onAir={onAir} next={next} compact />
            {liveStory && (
              <div className="mt-8 border-t border-night-rule pt-4">
                <h2 className="kicker text-night-soft">Live updates</h2>
                <div className="mt-2 [&_.prose-editorial]:text-[16px] [&_.prose-editorial]:text-white/85 [&_h3]:text-white [&_ol]:divide-night-rule [&_section]:border-night-rule [&_section]:mt-2 [&_.text-ink]:text-white [&_.text-ink-soft]:text-night-soft">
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
        </div>
        <section aria-labelledby="schedule-title" className="mt-16 border-t border-night-rule pt-8">
          <div className="flex items-end justify-between">
            <h2 id="schedule-title" className="headline text-[36px] leading-none md:text-[56px]">
              This week on RBAC Radio
            </h2>
            <Link href="/shows" className="meta text-night-soft hover:text-white">
              All programs →
            </Link>
          </div>
          <div className="mt-6">
            <ScheduleTable programs={programs} tone="dark" />
          </div>
          <p className="meta mt-4 text-night-soft">All times Philippine Standard Time (Asia/Manila).</p>
        </section>
      </div>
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
