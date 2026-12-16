import type { Metadata } from 'next'
import { StoryImage } from '@/components/media/StoryImage'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { StoryCard, StoryKicker, StoryMeta } from '@/components/cards/StoryCard'
import { HouseAd } from '@/components/ui/HouseAd'
import { OnAirWidget } from '@/components/shows/OnAirWidget'
import { SectionFeed } from '@/components/feed/SectionFeed'
import { SeeAllStories } from '@/components/feed/SeeAllStories'
import { ALL_STORIES_ID } from '@/components/feed/allStories'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { breadcrumbJsonLd, itemListJsonLd, pageMetadata } from '@/lib/seo'
import { JsonLd } from '@/components/site/StructuredData'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { getArticles, getOnAir, getTags } from '@/lib/content'
import { SECTIONS, SECTION_LABELS, isSection, type Section } from '@/lib/sections'

const INTROS: Record<Section, string> = {
  news: 'Bringing you news, entertainment, and stories that matter every day.',
  entertainment: 'Enjoy shows, movies, and music that brighten your day.',
  sports: 'Bringing you the latest sports news, live updates, and in-depth analysis from around the world.',
}

/** Stories on one page of the feed: an even number, for its two columns. */
const PAGE = 10
/** The lead story plus one page of the feed. */
const FIRST_PAGE = PAGE + 1
/** The newest stories in the sidebar, then "See all". */
const LATEST = 5

interface SectionPageProps {
  params: Promise<{ section: string }>
}

// Only the three sections exist: any other single-segment path gets the 404 page (notFound()
// below). Not `dynamicParams = false`: on Netlify that made the three sections themselves answer
// 404 once they were revalidated (seen on rbac-news.netlify.app, December 2026).

export function generateStaticParams() {
  return SECTIONS.map((section) => ({ section }))
}

export async function generateMetadata({ params }: SectionPageProps): Promise<Metadata> {
  const { section } = await params
  if (!isSection(section)) return {}
  return pageMetadata({ title: SECTION_LABELS[section], description: INTROS[section], path: `/${section}` })
}

export default async function SectionPage({ params }: SectionPageProps) {
  const { section } = await params
  if (!isSection(section)) notFound()
  const [{ items, total }, everything, allTags, { onAir, next }] = await Promise.all([
    getArticles({ section, limit: FIRST_PAGE }),
    getArticles({ section }),
    getTags(),
    getOnAir(),
  ])
  const label = SECTION_LABELS[section]
  const [lead, ...rest] = items
  const used = new Set(everything.items.flatMap((article) => article.tags.map((t) => t.slug)))
  const tags = allTags.filter((t) => used.has(t.slug))

  return (
    <div className="pb-24">
      <div className="site-container pt-12 md:pt-20">
        <SectionHeader as="h1" size={label.length > 8 ? 'xl-long' : 'xl'} label={`RBAC ${label}`} title={label} intro={INTROS[section]} count={`${total} ${total === 1 ? 'story' : 'stories'}`} />
        <div className="mt-12">
          <HouseAd />
        </div>
      </div>
      {lead && (
        <div className="site-container mt-6">
          <article className="group relative grid grid-cols-1 border border-rule bg-paper-raised lg:grid-cols-12">
            <div className="media-zoom relative aspect-[4/3] overflow-hidden bg-night lg:col-span-8 lg:aspect-auto lg:min-h-[560px]">
              {lead.heroImage?.url && <StoryImage image={lead.heroImage} alt="" priority fetchPriority="high" quality={62} sizes="(min-width: 1024px) 66vw, 100vw" />}
            </div>
            <div className="flex flex-col p-6 md:p-8 lg:col-span-4">
              <p className="kicker text-ink-soft">Lead story:</p>
              <StoryKicker article={lead} className="mt-5" />
              <h2 className="headline mt-3 text-[32px] leading-[1.0] text-ink md:text-[44px]">
                <Link href={`/${lead.section}/${lead.slug}`} prefetch={false} className="after:absolute after:inset-0">
                  <span className="underline-draw">{lead.title}</span>
                </Link>
              </h2>
              <p className="mt-4 text-[17px] leading-snug text-ink-soft">{lead.dek}</p>
              <StoryMeta article={lead} className="mt-4" />
              <div className="mt-8 lg:mt-auto">
                <ArrowButton decorative variant="dark">
                  Read story
                </ArrowButton>
              </div>
            </div>
          </article>
        </div>
      )}
      <div className="site-container mt-20 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-8">
          <h2 id={ALL_STORIES_ID} className="headline mb-8 scroll-mt-24 text-[34px] leading-none text-ink md:text-[48px]">{`All ${section}`}</h2>
          <SectionFeed section={section} initial={rest} total={total} tags={tags} skip={1} pageSize={PAGE} columns={2} />
        </div>
        <aside className="hidden lg:col-span-4 lg:block" aria-label="Sidebar">
          <div className="sticky top-24 space-y-10">
            <OnAirWidget onAir={onAir} next={next} compact />
            <div>
              <h2 className="inline-block bg-ink px-3 py-1.5 text-[14px] font-medium text-on-ink">Latest in {label}</h2>
              <ol className="border-t-[3px] border-ink">
                {items.slice(0, LATEST).map((article, i) => (
                  <li key={article._id} className="flex gap-4 border-b border-rule">
                    <span className="mono mt-4 w-6 shrink-0 text-[13px] text-ink-soft" aria-hidden="true">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <StoryCard article={article} variant="compact" hideDek className="flex-1" />
                  </li>
                ))}
              </ol>
              <SeeAllStories className="mt-6" />
            </div>
          </div>
        </aside>
      </div>
      <JsonLd data={breadcrumbJsonLd([{ name: label, path: `/${section}` }])} />
      <JsonLd data={itemListJsonLd(label, items)} />
    </div>
  )
}
