import type { Metadata } from 'next'
import { LegalPage } from '@/components/pages/LegalPage'
import { pageMetadata } from '@/lib/seo'
import { getSiteSettings } from '@/lib/content'

export const metadata: Metadata = pageMetadata({
  title: 'Privacy policy',
  description: 'How RBAC News handles newsletter and inquiry data under the Philippine Data Privacy Act of 2012.',
  path: '/privacy',
})

export default async function PrivacyPage() {
  const site = await getSiteSettings()
  return (
    <LegalPage title="Privacy policy" effective="4 December 2026" legalName={site.legalName}>
      <p>
        RBAC News (rbacnews.com) is operated by Rabino Broadcasting and Advertising Corporation (“RBAC”, “we”). We process personal data in line with
        the Data Privacy Act of 2012 (Republic Act No. 10173), its implementing rules and the issuances of the National Privacy Commission.
      </p>
      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Newsletter:</strong> your email address, the date you subscribed and the page you subscribed from.
        </li>
        <li>
          <strong>Advertise and contact forms:</strong> your name, company, email, phone number, budget range (advertising only) and message, plus the
          date received.
        </li>
        <li>
          <strong>Site analytics:</strong> aggregated, cookieless page-view data (page, referrer, country, device type). We do not use advertising
          trackers.
        </li>
      </ul>
      <h2>Why we collect it</h2>
      <p>
        Newsletter data is used only to send the briefing you asked for. Form data is used only to reply to you and, for advertising inquiries, to
        prepare a proposal. Analytics help us understand which stories and programs people read and listen to.
      </p>
      <h2>Where it is stored</h2>
      <p>
        {`Newsletter and inquiry records are stored in our content management system (Sanity) and, when email notifications are enabled, copied to our email provider (Resend) for delivery to ${site.email}. Both providers process data outside the Philippines under their own safeguards.`}
      </p>
      <h2>How long we keep it</h2>
      <p>Newsletter addresses are kept until you unsubscribe. Inquiry records are kept for 24 months after the last contact, then deleted.</p>
      <h2>Your rights</h2>
      <p>
        {`Under the Data Privacy Act you may ask to access, correct or delete your personal data, object to its processing, or withdraw consent. Email ${site.email} or call ${site.phone}. We respond within 15 working days.`}
      </p>
      <h2>Cookies</h2>
      <p>
        The site sets no advertising or tracking cookies. The radio player stores your volume preference, the breaking-news bar remembers that you
        dismissed it and the preloader remembers that it has run; all of these stay in your browser.
      </p>
      <h2>Children</h2>
      <p>The newsletter and forms are intended for people 18 and over.</p>
      <h2>Changes</h2>
      <p>We will post any change to this policy on this page with a new effective date.</p>
    </LegalPage>
  )
}
