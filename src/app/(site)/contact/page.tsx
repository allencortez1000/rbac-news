import type { Metadata } from 'next'
import { InquirySection } from '@/components/forms/InquirySection'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { JsonLd } from '@/components/site/StructuredData'
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo'
import { SocialIcon, socialLabel } from '@/components/ui/SocialIcon'
import { company } from '@/lib/company'
import { getSiteSettings } from '@/lib/content'

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteSettings()
  return pageMetadata({
    title: 'Contact',
    description: `Reach RBAC News: ${site.email}, ${site.phone}, and our social channels. Send a news tip, a request or a message.`,
    path: '/contact',
  })
}

export default async function ContactPage() {
  const site = await getSiteSettings()
  return (
    <div>
      <header className="site-container pb-16 pt-12 md:pb-20 md:pt-20">
        <SectionHeader
          as="h1"
          size="xl"
          label="Contact"
          title="Talk to the newsroom"
          intro={site.contactLine}
        />
      </header>

      {/* The two offices, from the company profile. */}
      <div className="site-container grid grid-cols-1 border-l border-t border-rule md:grid-cols-2">
        {company.offices.map((office) => (
          <section key={office.name} aria-label={office.name} className="flex flex-col border-b border-r border-rule p-6">
            <h2 className="kicker marker text-ink-soft">{office.name}</h2>
            <p className="mt-6 text-[20px] font-medium leading-snug tracking-[-0.01em] text-ink">{office.address}</p>
            <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <dt className="meta text-ink-soft">Email</dt>
                <dd className="mt-1">
                  <a href={`mailto:${office.email}`} className="break-all text-[18px] font-medium text-ink">
                    <span className="underline-draw">{office.email}</span>
                  </a>
                </dd>
              </div>
              <div>
                <dt className="meta text-ink-soft">Phone</dt>
                <dd className="mt-1">
                  <a href={`tel:${office.phone.replace(/[^\d+]/g, '')}`} className="mono text-[20px] text-ink">
                    {office.phone}
                  </a>
                </dd>
              </div>
            </dl>
          </section>
        ))}
        <section aria-label="Follow RBAC News" className="flex flex-col border-b border-r border-rule p-6 md:col-span-2">
          <h2 className="kicker marker text-ink-soft">Follow RBAC News</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {company.socials
              .filter((social) => social.url)
              .map((social) => (
                <li key={social.platform}>
                  <a
                    href={social.url ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${socialLabel(social.platform)}: ${social.handle}`}
                    className="flex min-h-11 items-center gap-2 rounded-[3px] bg-ink px-3 text-[15px] text-on-ink transition-colors hover:bg-rbac-red-deep hover:text-white"
                  >
                    <SocialIcon platform={social.platform} size={18} />
                    {social.handle}
                  </a>
                </li>
              ))}
          </ul>
        </section>
      </div>

      <div className="mt-20 md:mt-28">
        <InquirySection
          id="contact-form-title"
          kind="contact"
          label="Send a message"
          title="Got a story? Talk to RBAC"
          intro={site.contactLine}
        />
      </div>

      <JsonLd data={breadcrumbJsonLd([{ name: 'Contact', path: '/contact' }])} />
    </div>
  )
}
