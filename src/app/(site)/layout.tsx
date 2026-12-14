import type { ReactNode } from 'react'
import { MotionProvider } from '@/components/motion/MotionProvider'
import { PageTransition } from '@/components/motion/PageTransition'
import { PlayerProvider } from '@/components/player/PlayerProvider'
import { LiveDock } from '@/components/live/LiveDock'
import { LiveGate } from '@/components/live/LiveGate'
import { RadioPlayer } from '@/components/player/RadioPlayer'
import { BreakingStrip } from '@/components/site/BreakingStrip'
import { Preloader } from '@/components/site/Preloader'
import { SearchOverlayLazy } from '@/components/site/SearchOverlayLazy'
import { SECTION_LINKS, SiteFooter } from '@/components/site/SiteFooter'
import { SectionStrip } from '@/components/site/SectionStrip'
import { SiteHeader } from '@/components/site/SiteHeader'
import { OrganizationJsonLd } from '@/components/site/StructuredData'
import { dayShort } from '@/components/shows/format'
import { getBreakingArticle, getLiveStatus, getMegaMenu, getOnAir, getProgramSummaries, getSiteSettings } from '@/lib/content'
import { formatClock } from '@/lib/dates'
import { currentTime } from '@/lib/now'

// Pages are prerendered and refreshed at most every five minutes.
export const revalidate = 300

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [breaking, megaMenu, live, site, programs] = await Promise.all([getBreakingArticle(), getMegaMenu(), getLiveStatus(), getSiteSettings(), getProgramSummaries()])
  // The programme on air, or the next one, for the masthead: "Today 12:00 PM", "Tomorrow 9:00 AM", "Mon 9:00 AM".
  const manilaDay = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(date)
  const dayWord = (iso: string) => {
    const now = currentTime()
    const day = manilaDay(new Date(iso))
    if (day === manilaDay(now)) return 'Today'
    if (day === manilaDay(new Date(now.getTime() + 86400000))) return 'Tomorrow'
    return new Intl.DateTimeFormat('en-PH', { weekday: 'short', timeZone: 'Asia/Manila' }).format(new Date(iso))
  }
  const { onAir, next } = await getOnAir()
  const slot = onAir ?? next
  const status = slot
    ? {
        state: onAir ? ('on' as const) : ('next' as const),
        title: slot.program.title,
        // On air only while RBAC is live (see getOnAir), so then to the stream.
        href: onAir ? '/live' : `/shows/${slot.program.slug}`,
        cover: slot.program.coverArt?.url ?? null,
        when: onAir ? `${formatClock(slot.slot.start)}–${formatClock(slot.slot.end)}` : `${next ? dayWord(next.startsAt) : dayShort(slot.slot.day)} ${formatClock(slot.slot.start)}`,
      }
    : null
  // For the window that says the site is not live (LiveGate).
  const upNext = next ? { title: next.program.title, href: `/shows/${next.program.slug}`, when: `${dayWord(next.startsAt)} ${formatClock(next.slot.start)}` } : null
  const sections = SECTION_LINKS.filter((link) => link.href !== '/shows' || programs.length > 0)
  return (
    <MotionProvider>
      <PlayerProvider>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Preloader />
        <div id="site" className="flex min-h-screen flex-col">
          <BreakingStrip article={breaking} />
          <SiteHeader
            megaMenu={megaMenu}
            livePlatform={live.platform}
            hasShows={programs.length > 0}
            status={status}
            contact={{ email: site.email, phone: site.phone, socials: site.socials }}
          />
          <SectionStrip
            livePlatform={live.platform}
            items={[
              { label: 'Home', href: '/' },
              ...sections,
              { label: 'About', href: '/about' },
              { label: 'Advertise', href: '/advertise' },
              { label: 'Contact', href: '/contact' },
            ]}
          />
          <main id="main" tabIndex={-1} className="flex-1 outline-none">
            <PageTransition>{children}</PageTransition>
          </main>
          <SiteFooter site={site} sections={sections} />
        </div>
        <RadioPlayer />
        <LiveDock seasonal={live.seasonal} liveSetByHand={live.isLive ? live.platform : null} />
        <LiveGate channelId={live.youtubeChannelId || null} youtubeUrl={live.youtubeUrl} next={upNext} />
        <SearchOverlayLazy />
        <OrganizationJsonLd site={site} />
      </PlayerProvider>
    </MotionProvider>
  )
}
