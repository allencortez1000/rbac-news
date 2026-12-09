import type { Metadata } from 'next'
import { Reveal } from '@/components/motion/Reveal'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { JsonLd } from '@/components/site/StructuredData'
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo'
import { SERVICES } from '@/components/pages/services'
import { Illustration } from '@/components/ui/Illustration'
import { getSiteSettings } from '@/lib/content'

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteSettings()
  return pageMetadata({ title: 'About RBAC', description: site.about.intro[0], path: '/about' })
}

/** The company at a glance, from its official site. */
const FACTS = [
  { label: 'Established', value: '2025', note: 'Rabino Broadcasting and Advertising Corporation was established on February 24, 2025.' },
  { label: 'Services', value: '5', note: 'Online radio, digital advertising, public relations and information campaigns.' },
  { label: 'Live', value: 'YouTube', note: 'RBAC News streams live on its YouTube channel.' },
  { label: 'Newsroom', value: 'News', note: 'Bringing you news, entertainment, and stories that matter every day.' },
]

export default async function AboutPage() {
  const site = await getSiteSettings()
  return (
    <div>
      <header className="site-container pb-16 pt-12 md:pb-24 md:pt-20">
        <SectionHeader as="h1" label="About RBAC" title="Get to know us." intro={site.about.intro[0]} />
        {site.about.intro[1] && <p className="lead-text mt-8 max-w-3xl text-ink-soft lg:ml-[calc(100%*8/12)] lg:max-w-md">{site.about.intro[1]}</p>}
      </header>

      <section aria-label="Company at a glance" className="bg-night text-white" data-surface="night">
        <dl className="grid grid-cols-2 border-b border-night-rule lg:grid-cols-4">
          {FACTS.map((fact) => (
            <div key={fact.label} className="flex min-h-[260px] flex-col border-l-2 border-rbac-red p-5 md:min-h-[340px] md:p-6">
              <dt className="kicker order-2 mt-3 text-white">{fact.label}</dt>
              <dd className="headline order-1 text-[44px] leading-none md:text-[72px]">{fact.value}</dd>
              <dd className="order-3 mt-auto pt-8 text-[15px] leading-snug text-night-soft">{fact.note}</dd>
            </div>
          ))}
        </dl>
        <div className="site-container grid grid-cols-1 gap-12 py-20 md:grid-cols-2 md:gap-6 md:py-28">
          <div>
            <h2 className="kicker text-night-soft">{'// Our mission'}</h2>
            <p className="headline mt-5 text-[24px] leading-[1.18] md:text-[30px]">{site.about.mission}</p>
          </div>
          <div>
            <h2 className="kicker text-night-soft">{'// Our vision'}</h2>
            <p className="headline mt-5 text-[24px] leading-[1.18] md:text-[30px]">{site.about.vision}</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="about-services" className="py-20 md:py-28">
        <div className="site-container">
          <SectionHeader id="about-services" label="Services" title="Our services." intro={site.promise} href="/advertise" moreLabel="Work with us" />
        </div>
        <ol className="site-container mt-12 border border-rule p-0 md:mt-16">
          {SERVICES.map((service, index) => (
            <Reveal
              key={service.title}
              as="li"
              index={index}
              className="grid grid-cols-[64px_1fr] items-center border-b border-rule last:border-b-0 md:grid-cols-[96px_1fr_auto]"
            >
              <span className="mono grid h-16 place-items-center border-r border-rule text-[15px] text-ink md:h-24">{String(index + 1).padStart(2, '0')}</span>
              <span className="px-5 text-[22px] font-medium leading-tight tracking-[-0.02em] text-ink md:px-8 md:text-[34px]">{service.title}</span>
              <Illustration name={service.icon} size={56} className="mr-6 hidden md:block" />
            </Reveal>
          ))}
        </ol>
      </section>

      <section aria-labelledby="about-contact" className="bg-night py-20 text-white md:py-28" data-surface="night">
        <div className="site-container">
          <SectionHeader id="about-contact" tone="dark" label="Contact" title="Reach us anytime." intro={site.contactLine} href="/contact" moreLabel="Message us" />
          <dl className="mt-12 grid grid-cols-1 border-y border-night-rule sm:grid-cols-2">
            <div className="border-night-rule py-6 sm:border-r sm:pr-6">
              <dt className="kicker text-night-soft">Email</dt>
              <dd className="mt-3">
                <a href={`mailto:${site.email}`} className="break-all text-[22px] font-medium text-white">
                  <span className="underline-draw">{site.email}</span>
                </a>
              </dd>
            </div>
            <div className="border-t border-night-rule py-6 sm:border-t-0 sm:pl-6">
              <dt className="kicker text-night-soft">Phone</dt>
              <dd className="mono mt-3 text-[24px] text-white">
                <a href={`tel:${site.phone.replace(/[^\d+]/g, '')}`}>{site.phone}</a>
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <JsonLd data={breadcrumbJsonLd([{ name: 'About', path: '/about' }])} />
    </div>
  )
}
