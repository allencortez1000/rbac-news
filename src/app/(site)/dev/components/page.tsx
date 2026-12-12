import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { ShareRow } from '@/components/article/ShareRow'
import { StoryCard } from '@/components/cards/StoryCard'
import { InquiryForm } from '@/components/forms/InquiryForm'
import { AdvertiseBand } from '@/components/home/AdvertiseBand'
import { FeatureRail } from '@/components/home/FeatureRail'
import { selectHomeStories } from '@/components/home/homeStories'
import { LiveBand } from '@/components/home/LiveBand'
import { NewsletterForm } from '@/components/home/NewsletterForm'
import { TopFive } from '@/components/home/TopFive'
import { PlayButton } from '@/components/player/PlayButton'
import { liveTrack } from '@/components/shows/format'
import { OnAirWidget } from '@/components/shows/OnAirWidget'
import { ScheduleTable } from '@/components/shows/ScheduleTable'
import { BreakingStrip } from '@/components/site/BreakingStrip'
import { Avatar } from '@/components/ui/Avatar'
import { HouseAd } from '@/components/ui/HouseAd'
import { Logo } from '@/components/ui/Logo'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { getArticleSummaries, getAuthors, getBreakingArticle, getLiveStatus, getOnAir, getProgramSummaries, getSiteSettings } from '@/lib/content'
import { currentTime } from '@/lib/now'

export const metadata: Metadata = {
  title: 'Component demos',
  robots: { index: false, follow: false },
}

function Demo({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="border-t border-rule py-10">
      <div className="site-container">
        <h2 className="headline text-[32px] text-ink">{title}</h2>
        {note && <p className="meta mt-1 text-ink-soft">{note}</p>}
      </div>
      <div className="mt-6">{children}</div>
    </section>
  )
}

const stories = (count: number) => `${count} ${count === 1 ? 'story' : 'stories'}`

/** Every shared component on one page, with sample props. Not linked from the site and not indexed. */
export default async function ComponentsPage() {
  const site = await getSiteSettings()
  const [articles, breaking, live, { onAir, next }, programs, authors] = await Promise.all([
    getArticleSummaries(),
    getBreakingArticle(),
    getLiveStatus(),
    getOnAir(),
    getProgramSummaries(),
    getAuthors(),
  ])
  const home = selectHomeStories(articles, currentTime())
  const [first, second, third, fourth] = articles
  const count = (section: string) => articles.filter((a) => a.section === section).length

  return (
    <div className="pb-20">
      <div className="site-container py-10">
        <p className="kicker text-ink-soft">Developer</p>
        <h1 className="headline mt-2 text-[44px] text-ink md:text-[72px]">Components</h1>
        <p className="dek mt-3 max-w-xl">
          Every reusable component with sample props. Header, footer, player and search overlay are live in the chrome around this page (press
          Ctrl/Cmd-K).
        </p>
      </div>

      <Demo title="Logo" note="full · white · mark · mark-white, at the 28 / 40 px brand minimums">
        <div className="site-container flex flex-wrap items-center gap-8">
          <Logo />
          <Logo variant="mark" />
          <div className="bg-night p-4">
            <Logo variant="white" height={28} />
          </div>
          <div className="bg-night p-4">
            <Logo variant="mark-white" height={28} />
          </div>
        </div>
      </Demo>

      <Demo title="BreakingStrip" note="Dismiss is stored in sessionStorage; marquee pauses on hover">
        <BreakingStrip article={breaking} />
      </Demo>

      <Demo title="StoryCard" note="hero · lead · row · compact · numbered">
        {first && <StoryCard article={first} variant="hero" />}
        <div className="site-container mt-8 grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5">{second && <StoryCard article={second} />}</div>
          <div className="md:col-span-7">
            {third && <StoryCard article={third} variant="row" />}
            {fourth && <StoryCard article={fourth} variant="compact" />}
            {first && <StoryCard article={first} variant="numbered" index={1} />}
          </div>
        </div>
      </Demo>

      <Demo title="SectionHeader">
        <div className="site-container space-y-8">
          <SectionHeader title="News" number="03" href="/news" count={stories(count('news'))} />
          <SectionHeader title="Sports" size="xl" count={stories(count('sports'))} />
        </div>
      </Demo>

      <Demo title="LiveBand" note="Scroll into it: the page background flips to night">
        <LiveBand live={live} onAir={onAir} next={next} thumbnail="/media/on-air.jpg" text={site.promise} />
      </Demo>

      <Demo title="RadioPlayer / PlayButton" note="Press play: the pill appears bottom-left and survives navigation">
        <div className="site-container flex items-center gap-4">
          {programs[0] && <PlayButton track={liveTrack(programs[0], false)} />}
          <span className="text-ink-soft">Play the demo stream</span>
        </div>
      </Demo>

      <Demo title="OnAirWidget + ScheduleTable">
        <div className="site-container space-y-8">
          <div className="max-w-md">
            <OnAirWidget onAir={onAir} next={next} />
          </div>
          <ScheduleTable programs={programs} />
        </div>
      </Demo>

      <Demo title="TopFive">{home && <TopFive items={home.latest} title="Latest news" label="Latest" />}</Demo>

      <Demo title="FeatureRail">{home && <FeatureRail items={home.documentaries} />}</Demo>

      <Demo title="ShareRow + Avatar">
        <div className="site-container flex items-center gap-8">
          <ShareRow url="https://rbacnews.com/" title="RBAC News" />
          {authors[0] && <Avatar person={authors[0]} />}
        </div>
      </Demo>

      <Demo title="HouseAd" note="leaderboard · mpu (default creative)">
        <div className="site-container space-y-6">
          <HouseAd />
          <HouseAd size="mpu" />
        </div>
      </Demo>

      <Demo title="AdvertiseBand">
        <AdvertiseBand site={site} />
      </Demo>

      <Demo title="NewsletterForm + InquiryForm">
        <div className="site-container grid grid-cols-1 gap-12 md:grid-cols-2">
          <NewsletterForm />
          <InquiryForm kind="contact" />
        </div>
      </Demo>
    </div>
  )
}
