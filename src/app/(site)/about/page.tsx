import type { Metadata } from 'next'
import { Reveal } from '@/components/motion/Reveal'
import { JsonLd } from '@/components/site/StructuredData'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { Illustration, type IllustrationName } from '@/components/ui/Illustration'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { SocialIcon, socialLabel } from '@/components/ui/SocialIcon'
import { company } from '@/lib/company'
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo'

export const metadata: Metadata = pageMetadata({ title: 'About RBAC', description: company.overview[0], path: '/about' })

const SERVICE_ICONS: IllustrationName[] = ['news', 'digital', 'campaign']

/** The company at a glance, from its profile. */
const FACTS = [
  { label: 'Established', value: '2025', note: 'Rabino Broadcasting and Advertising Corporation, a Philippine corporation.' },
  { label: 'Offices', value: String(company.offices.length), note: 'Head office in Orion, Bataan; branch in Calapan City, Oriental Mindoro.' },
  { label: 'Primary coverage', value: String(company.coverage.primary.length), note: `${company.coverage.primary.join(' and ')}, with expansion to ${company.coverage.expansion.join(', ')}.` },
  { label: 'Corporate values', value: String(company.values.length), note: company.values.join(' · ') },
]

const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`

/** Who RBAC is, in the words of its company profile. */
export default function AboutPage() {
  const [first, ...more] = company.overview
  return (
    <div>
      <header className="site-container pb-16 pt-12 md:pb-24 md:pt-20">
        <SectionHeader as="h1" label="About RBAC" title="Get to know us." intro={first} />
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {more.map((paragraph, index) => (
            <p key={paragraph} className={index === 0 ? 'lead-text text-ink-soft lg:col-span-4 lg:col-start-5' : 'lead-text text-ink-soft lg:col-span-4'}>
              {paragraph}
            </p>
          ))}
        </div>
      </header>

      <section aria-label="Company at a glance" className="bg-night text-white" data-surface="night">
        <dl className="grid grid-cols-2 border-b border-night-rule lg:grid-cols-4">
          {FACTS.map((fact) => (
            <div key={fact.label} className="flex min-h-[240px] flex-col border-l-2 border-rbac-red p-5 md:min-h-[320px] md:p-6">
              <dt className="kicker order-2 mt-3 text-white">{fact.label}</dt>
              <dd className="headline order-1 text-[56px] leading-none md:text-[80px]">{fact.value}</dd>
              <dd className="order-3 mt-auto pt-8 text-[15px] leading-snug text-night-soft">{fact.note}</dd>
            </div>
          ))}
        </dl>
        <div className="site-container grid grid-cols-1 gap-12 py-20 md:grid-cols-2 md:gap-6 md:py-28">
          <div>
            <h2 className="kicker text-night-soft">{'// Vision'}</h2>
            <p className="headline mt-5 text-[28px] leading-[1.1] md:text-[40px]">{company.vision}</p>
          </div>
          <div>
            <h2 className="kicker text-night-soft">{'// Mission'}</h2>
            <ol className="mt-5 border-t border-night-rule">
              {company.mission.map((item, index) => (
                <li key={item} className="flex items-baseline gap-4 border-b border-night-rule py-4">
                  <span className="mono w-6 shrink-0 text-[13px] text-night-soft">{String(index + 1).padStart(2, '0')}</span>
                  <span className="text-[19px] leading-snug md:text-[22px]">{item}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section aria-labelledby="about-services" className="py-20 md:py-28">
        <div className="site-container">
          <SectionHeader id="about-services" label="What we do" title="Core services." href="/advertise" moreLabel="Work with us" />
        </div>
        <ul className="site-container mt-12 grid grid-cols-1 md:mt-16 md:grid-cols-3">
          {company.services.map((service, index) => (
            <Reveal key={service.title} as="li" index={index} className="-mt-px flex flex-col border border-rule p-6 first:mt-0 md:-ml-px md:mt-0 md:first:ml-0">
              <p className="kicker text-ink-soft">{String(index + 1).padStart(2, '0')}</p>
              <h3 className="mt-3 text-[24px] font-medium leading-tight tracking-[-0.02em] text-ink">{service.title}</h3>
              <Illustration name={SERVICE_ICONS[index] ?? 'broadcast'} size={96} className="my-8" />
              {service.lead && <p className="text-[15px] text-ink-soft">{service.lead}</p>}
              <ul className="mt-2 border-t border-rule">
                {service.items.map((item) => (
                  <li key={item} className="flex gap-3 border-b border-rule py-3 text-[16px] text-ink">
                    <span className="mt-[7px] h-[10px] w-[2px] shrink-0 bg-rbac-red" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </ul>
      </section>

      <section aria-labelledby="about-coverage" className="bg-night py-20 text-white md:py-28" data-surface="night">
        <div className="site-container">
          <SectionHeader id="about-coverage" tone="dark" label="Where we report" title="Coverage area." />
          <div className="mt-12 grid grid-cols-1 gap-6 md:mt-16 md:grid-cols-2">
            {[
              { label: 'Primary', places: company.coverage.primary },
              { label: 'Expansion', places: company.coverage.expansion },
            ].map((group) => (
              <div key={group.label} className="border-t-2 border-rbac-red pt-5">
                <h3 className="kicker text-night-soft">{group.label}</h3>
                <ul className="mt-4">
                  {group.places.map((place) => (
                    <li key={place} className="headline border-b border-night-rule py-3 text-[30px] leading-tight md:text-[40px]">
                      {place}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="about-values" className="py-20 md:py-28">
        <div className="site-container">
          <SectionHeader id="about-values" label="What we stand for" title="Corporate values." />
        </div>
        <ol className="site-container mt-12 grid grid-cols-2 border-l border-t border-rule md:mt-16 md:grid-cols-3 lg:grid-cols-6">
          {company.values.map((value, index) => (
            <Reveal key={value} as="li" index={index} className="flex min-h-[180px] flex-col justify-between border-b border-r border-rule p-5">
              <span className="mono text-[13px] text-ink-soft">{String(index + 1).padStart(2, '0')}</span>
              <span className="headline text-[26px] leading-tight text-ink md:text-[30px]">{value}</span>
            </Reveal>
          ))}
        </ol>
      </section>

      <section aria-labelledby="about-people" className="bg-paper-raised py-20 md:py-28">
        <div className="site-container">
          <SectionHeader id="about-people" label="Organizational structure" title="Our people." />
          <div className="mt-12 grid grid-cols-1 gap-x-6 gap-y-12 md:mt-16 md:grid-cols-2 lg:grid-cols-4">
            {company.organization.map((group) => (
              <div key={group.department} className="border-t-2 border-ink pt-4">
                <h3 className="kicker text-ink">{group.department}</h3>
                <dl className="mt-4 space-y-5">
                  {group.roles.map((role) => (
                    <div key={role.role}>
                      <dt className="meta text-ink-soft">{role.role}</dt>
                      {role.people.map((person) => (
                        <dd key={person} className="mt-1 text-[17px] font-medium leading-snug text-ink">
                          {person}
                        </dd>
                      ))}
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="about-ethics" className="site-container py-20 md:py-28">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="kicker text-ink-soft">{'// Commitment to ethical journalism'}</p>
            <h2 id="about-ethics" className="headline mt-4 text-[30px] leading-[1.06] text-ink md:text-[44px]">
              {company.ethics}
            </h2>
            <div className="mt-8">
              <ArrowButton href="/editorial-policy" variant="dark">
                Read our editorial policy
              </ArrowButton>
            </div>
          </div>
          <dl className="self-end border-t border-rule lg:col-span-4 lg:col-start-9">
            {[
              ['Company name', company.registration.companyName],
              ['Brand name', company.brand],
              ['Registration type', company.registration.type],
              ['Country of registration', company.registration.country],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-wrap justify-between gap-x-4 border-b border-rule py-3">
                <dt className="meta text-ink-soft">{label}</dt>
                <dd className="text-[15px] text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="about-contact" className="bg-night py-20 text-white md:py-28" data-surface="night">
        <div className="site-container">
          <SectionHeader id="about-contact" tone="dark" label="Contact" title="Reach us anytime." intro="Reach us anytime for questions or support." href="/contact" moreLabel="Message us" />
          <div className="mt-12 grid grid-cols-1 border-y border-night-rule md:grid-cols-2">
            {company.offices.map((office, index) => (
              <div key={office.name} className={index === 0 ? 'py-6 md:border-r md:border-night-rule md:pr-6' : 'border-t border-night-rule py-6 md:border-t-0 md:pl-6'}>
                <h3 className="kicker text-night-soft">{office.name}</h3>
                <p className="mt-3 text-[18px] leading-snug">{office.address}</p>
                <p className="mt-4">
                  <a href={`mailto:${office.email}`} className="break-all text-[17px] font-medium">
                    <span className="underline-draw">{office.email}</span>
                  </a>
                </p>
                <p className="mono mt-1 text-[18px]">
                  <a href={telHref(office.phone)}>{office.phone}</a>
                </p>
              </div>
            ))}
          </div>
          <ul className="mt-8 flex flex-wrap gap-2" aria-label="RBAC News on social media">
            {company.socials
              .filter((s) => s.url)
              .map((s) => (
                <li key={s.platform}>
                  <a
                    href={s.url ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${socialLabel(s.platform)}: ${s.handle}`}
                    className="flex min-h-11 items-center gap-2 rounded-[3px] bg-night-raised px-3 text-[15px] text-white transition-colors hover:bg-rbac-red"
                  >
                    <SocialIcon platform={s.platform} size={18} />
                    {s.handle}
                  </a>
                </li>
              ))}
          </ul>
        </div>
      </section>

      <JsonLd data={breadcrumbJsonLd([{ name: 'About', path: '/about' }])} />
    </div>
  )
}
