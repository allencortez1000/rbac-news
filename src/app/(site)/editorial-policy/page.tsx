import type { Metadata } from 'next'
import { JsonLd } from '@/components/site/StructuredData'
import { company, editorialPolicy as policy, sectionTitle, titleCase } from '@/lib/company'
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo'

const TITLE = 'Editorial, Confidentiality, and Exclusivity Policy'

export const metadata: Metadata = pageMetadata({
  title: 'Editorial policy',
  description: `${TITLE} of ${company.legalName} (Policy No. ${policy.policyNo}), effective ${policy.effective}.`,
  path: '/editorial-policy',
})

/** RBAC's editorial policy, word for word from the company's document, with a contents list. */
export default function EditorialPolicyPage() {
  const sections = policy.sections.map((section, index) => ({ ...section, ...sectionTitle(section.title), id: `section-${index + 1}` }))
  const [signedBy, ...signatory] = policy.signature
  return (
    <div className="site-container py-10 md:py-14">
      <p className="kicker text-ink-soft">{company.legalName}</p>
      <h1 className="headline mt-3 max-w-5xl text-[40px] leading-[0.98] text-ink md:text-[68px]">{TITLE}</h1>
      <dl className="mt-8 grid max-w-5xl grid-cols-1 border-t border-rule sm:grid-cols-3">
        {[
          ['Policy No.', policy.policyNo],
          ['Effective date', policy.effective],
          ['Approved by', policy.approvedBy],
        ].map(([label, value]) => (
          <div key={label} className="border-b border-rule py-3 sm:pr-4">
            <dt className="meta text-ink-soft">{label}</dt>
            <dd className="mt-1 text-[16px] text-ink">{value}</dd>
          </div>
        ))}
        <div className="border-b border-rule py-3 sm:col-span-3">
          <dt className="meta text-ink-soft">Applies to</dt>
          <dd className="mt-1 text-[16px] text-ink">{policy.appliesTo}</dd>
        </div>
      </dl>

      <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-6">
        <nav aria-label="Contents" className="lg:col-span-4">
          <div className="lg:sticky lg:top-24">
            <h2 className="inline-block bg-ink px-3 py-1.5 text-[14px] font-medium text-white">Contents</h2>
            <ol className="border-t-[3px] border-ink">
              {sections.map((section) => (
                <li key={section.id} className="border-b border-rule">
                  <a href={`#${section.id}`} className="flex min-h-11 items-baseline gap-3 py-2 text-[15px] text-ink hover:text-rbac-red-deep">
                    <span className="mono w-9 shrink-0 text-[12px] text-ink-soft">{section.number}</span>
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </nav>
        <div className="prose-editorial lg:col-span-8 [&_p:first-of-type::first-letter]:float-none [&_p:first-of-type::first-letter]:text-[inherit]">
          {sections.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="scroll-mt-24">
              <h2 id={`${section.id}-title`}>
                <span className="mono mr-3 text-[0.6em] text-ink-soft">{section.number}.</span>
                {section.title}
              </h2>
              {section.blocks.map((block, index) => {
                if (block.type === 'p') return <p key={index}>{block.text}</p>
                if (block.type === 'h3') return <h3 key={index}>{block.text}</h3>
                const List = block.type === 'ol' ? 'ol' : 'ul'
                return (
                  <List key={index}>
                    {block.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </List>
                )
              })}
            </section>
          ))}
          {signatory.length > 0 && (
            <p className="!mt-12 border-t border-rule pt-6">
              <span className="meta block text-ink-soft">{signedBy.replace(/:$/, '')}</span>
              <span className="mt-2 block font-medium text-ink">{titleCase(signatory[0])}</span>
              {signatory.slice(1).map((line) => (
                <span key={line} className="block text-ink-soft">
                  {titleCase(line)}
                </span>
              ))}
            </p>
          )}
        </div>
      </div>
      <JsonLd data={breadcrumbJsonLd([{ name: 'Editorial policy', path: '/editorial-policy' }])} />
    </div>
  )
}
