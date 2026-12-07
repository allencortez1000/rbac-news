import type { Metadata } from 'next'
import Link from 'next/link'
import { Reveal } from '@/components/motion/Reveal'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { JsonLd } from '@/components/site/StructuredData'
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo'
import { SERVICES } from '@/components/pages/services'
import { Illustration } from '@/components/ui/Illustration'
import { getAuthors } from '@/lib/content'

export const metadata: Metadata = pageMetadata({
  title: 'About RBAC',
  description:
    'Rabino Broadcasting and Advertising Corporation, established 24 February 2025: online radio, news, advertising and documentaries from Zambales, Philippines.',
  path: '/about',
})

const FACTS = [
  { label: 'Established', value: '2025', note: 'Incorporated 24 February 2025 in Zambales.' },
  { label: 'Services', value: '6', note: 'Radio, digital, PR, campaigns and documentaries under one roof.' },
  { label: 'Daily programs', value: '6', note: 'RBAC Radio on air Monday to Saturday, 6 AM to 10 PM.' },
  { label: 'Desks', value: '3', note: 'News, Entertainment and Sports, with live coverage on YouTube.' },
]

/** Roles still to be filled, shown after the authors. */
const OPEN_ROLES = [
  { initials: 'SM', role: 'Station Manager' },
  { initials: 'HS', role: 'Head of Sales' },
]

const MILESTONES = [
  {
    date: '24 Feb 2025',
    title: 'RBAC is established',
    text: 'Rabino Broadcasting and Advertising Corporation is incorporated as a media and marketing company.',
  },
  {
    date: '2025',
    title: 'RBAC Radio goes online',
    text: 'The first online radio programs begin streaming to Zambales and Bataan. (Placeholder milestone, update in the CMS.)',
  },
  { date: '2025', title: 'First documentary', text: 'The documentaries unit produces its first long-form film. (Placeholder milestone.)' },
  {
    date: '2026',
    title: 'Live on YouTube',
    text: 'Live streaming of breaking news and game nights begins on the RBAC News channel. (Placeholder milestone.)',
  },
  {
    date: 'Dec 2026',
    title: 'rbacnews.com relaunches',
    text: 'The company brochure becomes a working newsroom with live, radio and advertising in one place.',
  },
]

export default async function AboutPage() {
  const authors = await getAuthors()
  return (
    <div>
      <header className="site-container pb-16 pt-12 md:pb-24 md:pt-20">
        <SectionHeader
          as="h1"
          label="About RBAC"
          title="Rabino Broadcasting and Advertising Corporation."
          intro="A Philippine media and marketing company established on 24 February 2025. RBAC News is its newsroom; RBAC Radio is its voice. Bringing you news, entertainment, and stories that matter every day."
        />
      </header>

      <section aria-label="Company at a glance" className="bg-night text-white" data-surface="night">
        <dl className="grid grid-cols-2 border-b border-night-rule lg:grid-cols-4">
          {FACTS.map((fact) => (
            <div key={fact.label} className="flex min-h-[260px] flex-col border-l-2 border-rbac-red p-5 md:min-h-[340px] md:p-6">
              <dt className="kicker order-2 mt-3 text-white">{fact.label}</dt>
              <dd className="headline order-1 text-[56px] leading-none md:text-[80px]">{fact.value}</dd>
              <dd className="order-3 mt-auto pt-8 text-[15px] leading-snug text-night-soft">{fact.note}</dd>
            </div>
          ))}
        </dl>
        <div className="site-container grid grid-cols-1 gap-12 py-20 md:grid-cols-2 md:gap-6 md:py-28">
          <div>
            <h2 className="kicker text-night-soft">{'// Mission'}</h2>
            <p className="headline mt-5 text-[34px] leading-[1.0] md:text-[48px]">
              To help businesses, organizations and communities grow through storytelling and advertising.
            </p>
          </div>
          <div>
            <h2 className="kicker text-night-soft">{'// Vision'}</h2>
            <p className="headline mt-5 text-[34px] leading-[1.0] md:text-[48px]">
              To become a leading, trusted broadcasting and advertising company in the Philippines.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="about-services" className="py-20 md:py-28">
        <div className="site-container">
          <SectionHeader
            id="about-services"
            label="Services"
            title="What RBAC does."
            intro="Six services, planned and produced by one team."
            href="/advertise"
            moreLabel="Work with us"
          />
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

      <section aria-labelledby="about-team" className="bg-night py-20 text-white md:py-28" data-surface="night">
        <div className="site-container">
          <SectionHeader
            id="about-team"
            tone="dark"
            label="People"
            title="The team."
            intro="Placeholder roster: replace names and roles in the Authors list in the CMS."
          />
        </div>
        <ul className="mt-12 grid grid-cols-2 border-y border-night-rule sm:grid-cols-3 md:mt-16 lg:grid-cols-6">
          {authors.map((author) => (
            <li key={author.slug} className="group relative flex min-h-[240px] flex-col border-r border-night-rule p-5">
              <span aria-hidden="true" className="headline grid h-16 w-16 place-items-center bg-rbac-red text-[24px] text-white">
                {author.initials}
              </span>
              <p className="mt-auto pt-8 text-[17px] font-medium text-white">
                <Link href={`/author/${author.slug}`} className="after:absolute after:inset-0">
                  <span className="underline-draw">{author.name}</span>
                </Link>
              </p>
              <p className="meta mt-1 text-night-soft">{author.role}</p>
            </li>
          ))}
          {OPEN_ROLES.map((open) => (
            <li key={open.role} className="flex min-h-[240px] flex-col border-r border-night-rule p-5">
              <span
                aria-hidden="true"
                className="headline grid h-16 w-16 place-items-center border border-dashed border-night-field text-[24px] text-night-soft"
              >
                {open.initials}
              </span>
              <p className="mt-auto pt-8 text-[17px] font-medium text-white">To be announced</p>
              <p className="meta mt-1 text-night-soft">{open.role}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="about-timeline" className="site-container py-20 md:py-28">
        <SectionHeader id="about-timeline" label="Timeline" title="Milestones." />
        <ol className="mt-12 border-t border-rule md:mt-16">
          {MILESTONES.map((milestone, index) => (
            <Reveal key={milestone.title} as="li" index={index} className="grid grid-cols-1 gap-2 border-b border-rule py-8 md:grid-cols-12 md:gap-6">
              <p className="kicker marker text-ink md:col-span-3">{milestone.date}</p>
              <div className="md:col-span-9">
                <h3 className="headline text-[30px] leading-none text-ink md:text-[40px]">{milestone.title}</h3>
                <p className="mt-3 max-w-2xl text-[16px] text-ink-soft">{milestone.text}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </section>

      <JsonLd data={breadcrumbJsonLd([{ name: 'About', path: '/about' }])} />
    </div>
  )
}
