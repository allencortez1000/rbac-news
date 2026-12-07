import type { ReactNode } from 'react'
import { MotionProvider } from '@/components/motion/MotionProvider'
import { PageTransition } from '@/components/motion/PageTransition'
import { PlayerProvider } from '@/components/player/PlayerProvider'
import { RadioPlayer } from '@/components/player/RadioPlayer'
import { BreakingStrip } from '@/components/site/BreakingStrip'
import { Preloader } from '@/components/site/Preloader'
import { SearchOverlayLazy } from '@/components/site/SearchOverlayLazy'
import { SiteFooter } from '@/components/site/SiteFooter'
import { SiteHeader } from '@/components/site/SiteHeader'
import { OrganizationJsonLd } from '@/components/site/StructuredData'
import { getBreakingArticle, getLiveStatus, getMegaMenu, getSiteSettings } from '@/lib/content'

// Pages are prerendered and refreshed at most every five minutes.
export const revalidate = 300

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [breaking, megaMenu, live, site] = await Promise.all([getBreakingArticle(), getMegaMenu(), getLiveStatus(), getSiteSettings()])
  return (
    <MotionProvider>
      <PlayerProvider>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Preloader />
        <div id="site" className="flex min-h-screen flex-col">
          <BreakingStrip article={breaking} />
          <SiteHeader megaMenu={megaMenu} isLive={live.isLive} />
          <main id="main" tabIndex={-1} className="flex-1 outline-none">
            <PageTransition>{children}</PageTransition>
          </main>
          <SiteFooter site={site} />
        </div>
        <RadioPlayer />
        <SearchOverlayLazy />
        <OrganizationJsonLd site={site} />
      </PlayerProvider>
    </MotionProvider>
  )
}
