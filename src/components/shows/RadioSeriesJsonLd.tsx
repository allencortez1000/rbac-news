import { croppedImageUrl } from '@/lib/seo'
import { JsonLd } from '@/components/site/StructuredData'
import type { Program, ProgramSummary } from '@/lib/content/types'
import { SITE_URL, absoluteUrl } from '@/lib/site'

/** RadioSeries structured data for a program; the program page adds its description. */
export function RadioSeriesJsonLd({ program, description }: { program: ProgramSummary | Program; description?: string }) {
  return (
    <JsonLd
      data={{
        '@context': 'https://schema.org',
        '@type': 'RadioSeries',
        name: program.title,
        url: absoluteUrl(`/shows/${program.slug}`),
        image: program.coverArt?.url ? croppedImageUrl(program.coverArt.url, 800, 800) : undefined,
        actor: program.host ? { '@type': 'Person', name: program.host.name } : undefined,
        productionCompany: { '@type': 'Organization', '@id': `${SITE_URL}/#organization` },
        description,
      }}
    />
  )
}
