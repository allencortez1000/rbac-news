import Link from 'next/link'
import { currentTime } from '@/lib/now'
import type { SiteSettings } from '@/lib/content/types'
import { Logo } from '../ui/Logo'
import { SocialIcon, socialLabel } from '../ui/SocialIcon'

export const SECTION_LINKS = [
  { label: 'News', href: '/news' },
  { label: 'Entertainment', href: '/entertainment' },
  { label: 'Sports', href: '/sports' },
  { label: 'Live', href: '/live' },
  { label: 'Shows', href: '/shows' },
]

const COMPANY_LINKS = [
  { label: 'About RBAC', href: '/about' },
  { label: 'Advertise', href: '/advertise' },
  { label: 'Contact', href: '/contact' },
  { label: 'Editorial policy', href: '/editorial-policy' },
  { label: 'Search', href: '/search' },
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
]

const linkClass = 'inline-flex min-h-10 items-center text-[15px] text-night-soft transition-colors hover:text-white'
const headingClass = 'inline-block bg-night-soft px-4 py-1.5 text-[14px] font-medium text-ink'

/** "2025-02-24" → "24 February 2025" */
function longDate(ymd: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${ymd}T00:00:00Z`))
}

export function SiteFooter({ site, sections }: { site: SiteSettings; sections: { label: string; href: string }[] }) {
  return (
    <footer className="bg-coal text-white" data-surface="night">
      <div className="site-container pb-10 pt-20 md:pt-28">
        <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-6">
          <div className="lg:col-span-5">
            <Link aria-label="RBAC News home" className="inline-flex items-center" href="/">
              <Logo variant="white" height={56} className="!h-11 !w-auto md:!h-14" loading="lazy" />
            </Link>
            <p className="headline mt-8 max-w-md text-[30px] leading-[1.02] text-white md:text-[40px]">{site.tagline}</p>
            <ul className="mt-8 flex flex-wrap gap-2" aria-label="Social media">
              {site.socials.map((s) => (
                <li key={s.url}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={socialLabel(s.platform)}
                    className="grid h-11 w-11 place-items-center rounded-[3px] bg-night text-white transition-colors hover:bg-rbac-red"
                    data-analytics="social"
                  >
                    <SocialIcon platform={s.platform} />
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:col-span-7 lg:items-end">
            <nav aria-label="Sections" className="border-l-[3px] border-night-rule">
              <h2 className={headingClass}>Sections</h2>
              <ul className="mt-3 px-4">
                {sections.map((l) => (
                  <li key={l.href}>
                    <Link className={linkClass} href={l.href}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Company" className="border-l-[3px] border-night-rule">
              <h2 className={headingClass}>Company</h2>
              <ul className="mt-3 px-4">
                {COMPANY_LINKS.map((l) => (
                  <li key={l.href}>
                    <Link className={linkClass} href={l.href}>
                      {l.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <a className={linkClass} href="/feed.xml">
                    RSS feed
                  </a>
                </li>
              </ul>
            </nav>
            <div className="border-l-[3px] border-night-rule">
              <h2 className={headingClass}>Connect</h2>
              <ul className="mt-3 px-4">
                <li>
                  <a href={`mailto:${site.email}`} className={`${linkClass} break-all`}>
                    {site.email}
                  </a>
                </li>
                <li>
                  <a href={`tel:${site.phone.replace(/[^\d+]/g, '')}`} className={`${linkClass} mono`}>
                    {site.phone}
                  </a>
                </li>
                {site.address && <li className="pt-2 text-[15px] text-night-soft">{site.address}</li>}
              </ul>
            </div>
          </div>
        </div>
        <div className="mt-20 flex flex-wrap items-end justify-between gap-4 border-t border-night-rule pt-6">
          <p className="meta text-night-soft">
            © {currentTime().getFullYear()} {site.legalName}
          </p>
          <p className="meta text-night-soft">
            Established {longDate(site.foundingDate)}
            {site.address && ` / ${site.address}`}
          </p>
        </div>
      </div>
    </footer>
  )
}
