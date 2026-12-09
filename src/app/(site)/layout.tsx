import type { ReactNode } from 'react'
import { MotionProvider } from '@/components/motion/MotionProvider'
import { PageTransition } from '@/components/motion/PageTransition'
import { PlayerProvider } from '@/components/player/PlayerProvider'
import { RadioPlayer } from '@/components/player/RadioPlayer'
import { BreakingStrip } from '@/components/site/BreakingStrip'
import { Preloader } from '@/components/site/Preloader'
import { SearchOverlayLazy } from '@/components/site/SearchOverlayLazy'
import { SECTION_LINKS, SiteFooter } from '@/components/site/SiteFooter'
import { SiteHeader } from '@/components/site/SiteHeader'
import { OrganizationJsonLd } from '@/components/site/StructuredData'
import { getBreakingArticle, getLiveStatus, getMegaMenu, getProgramSummaries, getSiteSettings } from '@/lib/content'

// Pages are prerendered and refreshed at most every five minutes.
export const revalidate = 300

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [breaking, megaMenu, live, site, programs] = await Promise.all([getBreakingArticle(), getMegaMenu(), getLiveStatus(), getSiteSettings(), getProgramSummaries()])
  const sections = SECTION_LINKS.filter((link) => {
    const key = link.href.slice(1) as keyof typeof megaMenu
    return key in megaMenu ? megaMenu[key].length > 0 : link.href !== '/shows' || programs.length > 0
  })
  return (
    <MotionProvider>
      <PlayerProvider>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Preloader />
        <div id="site" className="flex min-h-screen flex-col">
          <BreakingStrip article={breaking} />
          <SiteHeader megaMenu={megaMenu} isLive={live.isLive} hasShows={programs.length > 0} />
          <main id="main" tabIndex={-1} className="flex-1 outline-none">
            <PageTransition>{children}</PageTransition>
          </main>
          <SiteFooter site={site} sections={sections} />
        </div>
        <RadioPlayer />
        <SearchOverlayLazy />
        <OrganizationJsonLd site={site} />
      </PlayerProvider>
    </MotionProvider>
  )
}
