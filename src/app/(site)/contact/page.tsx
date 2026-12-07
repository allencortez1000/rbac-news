import type { Metadata } from 'next'
import { InquirySection } from '@/components/forms/InquirySection'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { JsonLd } from '@/components/site/StructuredData'
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo'
import { SocialIcon, socialLabel } from '@/components/ui/SocialIcon'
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
          title="Talk to the newsroom."
          intro="News tips, requests for coverage, program ideas or anything else. We read every message."
        />
      </header>

      <dl className="site-container grid grid-cols-1 border-l border-t border-rule sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex min-h-[180px] flex-col justify-between border-b border-r border-rule p-6">
          <dt className="kicker marker text-ink-soft">Email</dt>
          <dd className="mt-6">
            <a href={`mailto:${site.email}`} className="break-all text-[20px] font-medium tracking-[-0.01em] text-ink">
              <span className="underline-draw">{site.email}</span>
            </a>
          </dd>
        </div>
        <div className="flex min-h-[180px] flex-col justify-between border-b border-r border-rule p-6">
          <dt className="kicker marker text-ink-soft">Phone</dt>
          <dd className="mt-6">
            <a href={`tel:${site.phone.replace(/[^\d+]/g, '')}`} className="mono text-[24px] text-ink">
              {site.phone}
            </a>
          </dd>
        </div>
        <div className="flex min-h-[180px] flex-col justify-between border-b border-r border-rule p-6">
          <dt className="kicker marker text-ink-soft">Address</dt>
          <dd className="mt-6 text-[20px] font-medium tracking-[-0.01em] text-ink">{site.address}</dd>
        </div>
        <div className="flex min-h-[180px] flex-col justify-between border-b border-r border-rule p-6">
          <dt className="kicker marker text-ink-soft">Follow</dt>
          <dd>
            <ul className="mt-6 flex flex-wrap gap-2">
              {site.socials.map((social) => (
                <li key={social.platform}>
                  <a
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={socialLabel(social.platform)}
                    className="grid h-11 w-11 place-items-center rounded-[3px] bg-ink text-white transition-colors hover:bg-rbac-red-deep"
                  >
                    <SocialIcon platform={social.platform} size={18} />
                  </a>
                </li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>

      <div className="mt-20 md:mt-28">
        <InquirySection
          id="contact-form-title"
          kind="contact"
          label="Send a message"
          title="Got a story? Talk to RBAC."
          intro="Get in touch and we will come back to you within one business day."
        />
      </div>

      <JsonLd data={breadcrumbJsonLd([{ name: 'Contact', path: '/contact' }])} />
    </div>
  )
}
