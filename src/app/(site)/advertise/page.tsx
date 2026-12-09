import type { Metadata } from 'next'
import { InquirySection } from '@/components/forms/InquirySection'
import { Reveal } from '@/components/motion/Reveal'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { JsonLd } from '@/components/site/StructuredData'
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo'
import { SERVICES } from '@/components/pages/services'
import { AdVideos } from '@/components/pages/AdVideos'
import { Illustration } from '@/components/ui/Illustration'
import { getAdVideos, getSiteSettings } from '@/lib/content'
import { cx } from '@/lib/cx'

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteSettings()
  return pageMetadata({ title: 'Advertise with RBAC', description: `${site.services.list.join(', ')}. ${site.contactLine}`, path: '/advertise' })
}

export default async function AdvertisePage() {
  const [site, ads] = await Promise.all([getSiteSettings(), getAdVideos()])
  return (
    <div>
      <header className="site-container pb-16 pt-12 md:pb-24 md:pt-20">
        <SectionHeader
          as="h1"
          label="Advertise with RBAC"
          title="Our services."
          intro={site.about.intro[1] ?? site.description}
          href="#inquiry"
          moreLabel="Message us"
        />
      </header>

      <section aria-labelledby="services-title" className="bg-night py-20 text-white md:py-28" data-surface="night">
        <div className="site-container">
          <SectionHeader
            id="services-title"
            tone="dark"
            label="What we do"
            title="What we do."
            intro={site.promise}
          />
        </div>
        <ol className="mt-12 grid grid-cols-1 border-y border-night-rule sm:grid-cols-2 md:mt-16 lg:grid-cols-3">
          {SERVICES.map((service, index) => (
            // The stagger restarts on every row of three.
            <Reveal key={service.title} as="li" index={index % 3} className="flex min-h-[320px] flex-col border-b border-r border-night-rule p-6 md:p-8">
              <p className="kicker text-night-soft">{String(index + 1).padStart(2, '0')}</p>
              <h3 className="mt-3 text-[22px] font-medium leading-tight tracking-[-0.02em] text-white">{service.title}</h3>
              <Illustration name={service.icon} size={104} className="mx-auto my-8" />
            </Reveal>
          ))}
        </ol>
      </section>

      {ads.length > 0 && (
      <section id="advertisers" aria-labelledby="advertisers-title" className="site-container scroll-mt-20 py-20 md:py-28">
        <SectionHeader
          id="advertisers-title"
          label="Our advertisers"
          title="On air with RBAC."
          intro="Videos from the businesses and brands that advertise with us."
          href="#inquiry"
          moreLabel="Advertise with us"
        />
        <AdVideos ads={ads} />
      </section>
      )}

      {site.packages.length > 0 && (
      <section aria-labelledby="packages-title" className="site-container py-20 md:py-28">
        <SectionHeader
          id="packages-title"
          label="Rate cards"
          title="Packages."
          intro="Prices are quoted per campaign. Ask for the media kit for full rate cards."
        />
        <div className="mt-12 overflow-x-auto border border-rule">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <caption className="sr-only">Advertising packages</caption>
            <thead>
              <tr className="border-b border-rule bg-paper-raised">
                <th scope="col" className="kicker w-[180px] p-5 align-bottom text-ink-soft">
                  Package
                </th>
                {site.packages.map((pkg) => (
                  <th key={pkg.name} scope="col" className={cx('border-l border-rule p-5 align-bottom', pkg.highlight && 'bg-night text-white')}>
                    {pkg.highlight && <span className="kicker marker mb-3 block text-white">Most popular</span>}
                    <span className="headline block text-[34px] leading-none">{pkg.name}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-rule align-top last:border-b-0">
                <th scope="row" className="kicker p-5 text-ink-soft">
                  Price
                </th>
                {site.packages.map((pkg) => (
                  <td key={pkg.name} className="border-l border-rule p-5 text-ink">
                    <span className="mono text-[15px]">{pkg.price}</span>
                  </td>
                ))}
              </tr>
              <tr className="border-b border-rule align-top last:border-b-0">
                <th scope="row" className="kicker p-5 text-ink-soft">
                  Best for
                </th>
                {site.packages.map((pkg) => (
                  <td key={pkg.name} className="border-l border-rule p-5 text-ink">
                    <span className="text-[16px]">{pkg.audience}</span>
                  </td>
                ))}
              </tr>
              <tr className="border-b border-rule align-top last:border-b-0">
                <th scope="row" className="kicker p-5 text-ink-soft">
                  Includes
                </th>
                {site.packages.map((pkg) => (
                  <td key={pkg.name} className="border-l border-rule p-5 text-ink">
                    <ul className="space-y-2 text-[15.5px]">
                      {pkg.includes.map((item) => (
                        <li key={item} className="flex gap-3">
                          <span className="mt-[5px] h-[13px] w-[2px] shrink-0 bg-rbac-red" aria-hidden="true" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      )}

      {site.audienceStats.length > 0 && (
      <section aria-labelledby="audience-title" className="bg-night pt-20 text-white md:pt-28" data-surface="night">
        <div className="site-container">
          <SectionHeader
            id="audience-title"
            tone="dark"
            label="Reach"
            title="Audience."
            intro="Listeners, readers and followers across RBAC Radio, rbacnews.com and our social channels."
          />
        </div>
        <dl className="mt-12 grid grid-cols-1 border-b border-night-rule sm:grid-cols-2 md:mt-16 lg:grid-cols-4">
          {site.audienceStats.map((stat) => (
            <div key={stat.label} className="flex min-h-[300px] flex-col border-l-2 border-rbac-red p-6">
              <dt className="kicker order-2 mt-3 text-white">{stat.label}</dt>
              <dd className="headline order-1 text-[56px] leading-none text-white md:text-[72px]">{stat.value}</dd>
              {stat.note && <dd className="order-3 mt-auto pt-10 text-[15px] leading-snug text-night-soft">{stat.note}</dd>}
            </div>
          ))}
        </dl>
      </section>

      )}

      <div id="inquiry" className="scroll-mt-20">
        <InquirySection
          id="inquiry-title"
          kind="advertise"
          label="Start a campaign"
          title="Message us."
          intro={`${site.contactLine} Email ${site.email} or call ${site.phone}.`}
        />
      </div>

      <JsonLd data={breadcrumbJsonLd([{ name: 'Advertise', path: '/advertise' }])} />
    </div>
  )
}
