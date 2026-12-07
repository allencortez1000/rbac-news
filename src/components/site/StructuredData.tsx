import { SITE_URL } from '@/lib/site'
import type { SiteSettings } from '@/lib/content/types'

/** JSON-LD for search engines. Escapes "<" so content cannot close the script tag. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
}

export function OrganizationJsonLd({ site }: { site: SiteSettings }) {
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'NewsMediaOrganization',
          '@id': `${SITE_URL}/#organization`,
          name: site.siteName,
          legalName: site.legalName,
          url: `${SITE_URL}/`,
          logo: { '@type': 'ImageObject', url: `${SITE_URL}/brand/logo-512.png`, width: 512, height: 512 },
          foundingDate: site.foundingDate,
          email: site.email,
          telephone: site.phone,
          address: { '@type': 'PostalAddress', addressLocality: site.address, addressCountry: 'PH' },
          sameAs: site.socials.map((s) => s.url),
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          url: `${SITE_URL}/`,
          name: site.siteName,
          potentialAction: {
            '@type': 'SearchAction',
            target: `${SITE_URL}/search?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        }}
      />
    </>
  )
}
