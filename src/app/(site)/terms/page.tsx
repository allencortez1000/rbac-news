import type { Metadata } from 'next'
import { LegalPage } from '@/components/pages/LegalPage'
import { pageMetadata } from '@/lib/seo'
import { getSiteSettings } from '@/lib/content'

export const metadata: Metadata = pageMetadata({
  title: 'Terms of use',
  description: 'Terms of use for rbacnews.com and RBAC Radio.',
  path: '/terms',
})

export default async function TermsPage() {
  const site = await getSiteSettings()
  return (
    <LegalPage title="Terms of use" effective="4 December 2026" legalName={site.legalName}>
      <p>By using rbacnews.com, the RBAC Radio stream and our live broadcasts you agree to these terms.</p>
      <h2>Content</h2>
      <p>
        Articles, audio, video and images on this site are owned by RBAC or licensed to it. You may share links and short quotations with attribution.
        Republishing full articles, episodes or streams requires written permission.
      </p>
      <h2>Accuracy and corrections</h2>
      <p>
        {`We work to publish accurate, fair reporting. When we get something wrong we correct it and mark the story as updated. Send corrections to ${site.email}.`}
      </p>
      <h2>Third-party services</h2>
      <p>Live streams are delivered through YouTube and are subject to YouTube’s terms. Social links lead to platforms we do not control.</p>
      <h2>Advertising</h2>
      <p>Advertising and sponsorship are governed by a separate agreement issued with each campaign. Sponsored content is labelled.</p>
      <h2>Liability</h2>
      <p>
        The site is provided as is. To the extent allowed by Philippine law, RBAC is not liable for loss arising from use of the site or interruption of
        the stream.
      </p>
      <h2>Governing law</h2>
      <p>These terms are governed by the laws of the Republic of the Philippines.</p>
    </LegalPage>
  )
}
