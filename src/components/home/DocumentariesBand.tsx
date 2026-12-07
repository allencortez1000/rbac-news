import type { ArticleSummary } from '@/lib/content/types'
import { FeatureRail } from './FeatureRail'
import { SectionHeader } from '@/components/ui/SectionHeader'

const PLATFORMS = ['Facebook', 'YouTube', 'TikTok', 'Instagram', 'X', 'LinkedIn']

/** The night band of documentaries and features, closed by the platforms RBAC publishes on. */
export function DocumentariesBand({ items }: { items: ArticleSummary[] }) {
  return (
    <section aria-labelledby="home-docs" className="bg-night py-20 text-white md:pt-32" data-surface="night">
      <div className="site-container">
        <SectionHeader
          id="home-docs"
          title="Documentaries & features."
          label="RBAC Documentaries"
          tone="dark"
          intro="Long-form films and features from the RBAC Documentaries team, made in Zambales, Bataan and Pampanga."
          count={`${items.length} films`}
        />
      </div>
      <div className="mt-12 md:mt-16">
        <FeatureRail items={items} />
      </div>
      <div className="site-container mt-24 text-center md:mt-32">
        <h2 className="headline text-[34px] leading-none md:text-[48px]">Listen and watch everywhere.</h2>
        <p className="mt-4 text-[16px] text-night-soft">RBAC News and RBAC Radio on the platforms you already use.</p>
      </div>
      <ul className="mt-10 grid grid-cols-2 border-y border-night-rule sm:grid-cols-3 lg:grid-cols-6" aria-label="RBAC on social platforms">
        {PLATFORMS.map((platform) => (
          <li
            key={platform}
            className="mono flex h-24 items-center justify-center border-b border-r border-night-rule text-[13px] uppercase tracking-[0.14em] text-white lg:border-b-0"
          >
            {platform}
          </li>
        ))}
      </ul>
    </section>
  )
}
