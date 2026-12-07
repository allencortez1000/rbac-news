import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Avatar } from '@/components/ui/Avatar'
import { HouseAd } from '@/components/ui/HouseAd'
import { OnAirWidget } from '@/components/shows/OnAirWidget'
import { PortableBody } from '@/components/article/PortableBody'
import { ReadingProgress } from '@/components/article/ReadingProgress'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { ShareRow } from '@/components/article/ShareRow'
import { latestStories, relatedStories } from '@/components/article/stories'
import { articleJsonLd, breadcrumbJsonLd, ogImageUrl } from '@/lib/seo'
import { StoryCard } from '@/components/cards/StoryCard'
import { LiveBlog } from '@/components/live/LiveBlog'
import { JsonLd } from '@/components/site/StructuredData'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { Timestamp } from '@/components/ui/Timestamp'
import { getArticle, getArticleSummaries, getOnAir } from '@/lib/content'
import { cx } from '@/lib/cx'
import { formatLongDate, readTimeLabel } from '@/lib/dates'
import { objectPosition } from '@/lib/image-loader'
import { SECTION_LABELS, isSection } from '@/lib/sections'
import { absoluteUrl } from '@/lib/site'

interface ArticlePageProps {
  params: Promise<{ section: string; slug: string }>
}

async function findArticle(params: ArticlePageProps['params']) {
  const { section, slug } = await params
  return isSection(section) ? getArticle(section, slug) : null
}

export async function generateStaticParams() {
  return (await getArticleSummaries()).map((a) => ({ section: a.section, slug: a.slug }))
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const article = await findArticle(params)
  if (!article) return {}
  const url = absoluteUrl(`/${article.section}/${article.slug}`)
  const image = ogImageUrl({ title: article.title, kicker: article.kicker })
  return {
    title: article.title,
    description: article.dek,
    authors: [{ name: article.author.name, url: absoluteUrl(`/author/${article.author.slug}`) }],
    alternates: { canonical: url },
    openGraph: {
      title: article.title,
      description: article.dek,
      url,
      images: [{ url: image, width: 1200, height: 630 }],
      type: 'article',
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt ?? article.publishedAt,
      authors: [article.author.name],
      section: SECTION_LABELS[article.section],
      tags: article.tags.map((t) => t.name),
    },
    twitter: { card: 'summary_large_image', title: article.title, description: article.dek, images: [image] },
  }
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const article = await findArticle(params)
  if (!article) notFound()
  const [all, { onAir, next }] = await Promise.all([getArticleSummaries(), getOnAir()])
  const latest = latestStories(all, article)
  const related = relatedStories(all, article)
  const nextStory = related[0]

  const path = `/${article.section}/${article.slug}`
  const url = absoluteUrl(path)
  const sectionLabel = SECTION_LABELS[article.section]
  const live = article.type === 'liveblog'
  const hero = article.heroImage
  const author = article.author

  return (
    <article>
      <ReadingProgress targetId="article-body" />
      <header className="bg-night pb-12 pt-10 text-white md:pb-16 md:pt-16" data-surface="night">
        <div className="site-container">
          <p className="kicker flex flex-wrap items-center gap-x-3 gap-y-1 text-night-soft">
            <Link href="/" className="hover:text-white">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <Link href={`/${article.section}`} className="hover:text-white">
              {sectionLabel}
            </Link>
            <span aria-hidden="true">/</span>
            <span className={cx('flex items-center', !live && 'marker', article.breaking || live ? 'text-white' : 'text-night-soft')}>
              {live && <span className="live-dot mr-2.5" style={{ width: 8, height: 8 }} aria-hidden="true" />}
              {article.breaking ? 'Breaking' : article.kicker}
            </span>
          </p>
          <div className="mt-8 grid grid-cols-1 items-end gap-8 lg:grid-cols-12 lg:gap-10">
            <h1 className="headline text-[40px] leading-[0.97] lg:col-span-8 md:text-[64px] xl:text-[76px]">{article.title}</h1>
            <div className="lg:col-span-4">
              <p className="lead-text text-white/90">{article.dek}</p>
            </div>
          </div>
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-night-rule pt-5">
            <div className="flex items-center gap-3">
              <Avatar person={author} size={44} />
              <div>
                <Link href={`/author/${author.slug}`} className="text-[15px] font-medium text-white">
                  <span className="underline-draw">{author.name}</span>
                </Link>
                <p className="meta text-night-soft">
                  <Timestamp iso={article.publishedAt} prefix="Published " />
                  {article.updatedAt && (
                    <>
                      {' / '}
                      <Timestamp iso={article.updatedAt} prefix="Updated " />
                    </>
                  )}
                  {' / '}
                  {readTimeLabel(article.readTime)}
                </p>
              </div>
            </div>
            <ShareRow url={url} title={article.title} tone="dark" />
          </div>
        </div>
      </header>

      <figure className="bg-night">
        <div className="bg-rbac-red pl-2 md:pl-2.5">
          <div className="relative w-full overflow-hidden bg-night aspect-[4/5] md:aspect-video lg:aspect-auto lg:h-[min(78vh,820px)]">
            {hero?.url && (
              <Image
                src={hero.url}
                alt={hero.alt}
                fill
                priority
                fetchPriority="high"
                quality={62}
                sizes="100vw"
                className="object-cover"
                style={{ objectPosition: objectPosition(hero as { hotspot?: { x: number; y: number } }) }}
              />
            )}
          </div>
        </div>
        {(hero?.caption || hero?.credit) && (
          <figcaption className="site-container meta bg-paper py-3 text-ink-soft">
            {hero.caption} {hero.credit && <span>Photo: {hero.credit}</span>}
          </figcaption>
        )}
      </figure>

      <div className="site-container mt-12 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-8">
          <div id="article-body" className="mx-auto lg:ml-[calc((100%-680px)/2)] lg:mr-0">
            <PortableBody value={article.body} />
            {live && (
              <div className="max-w-[680px]">
                <LiveBlog slug={article.slug} initial={article.liveUpdates ?? []} />
              </div>
            )}
            <div className="mt-12 max-w-[680px]">
              {article.tags.length > 0 && (
                <ul className="flex flex-wrap gap-2" aria-label="Tags">
                  {article.tags.map((tag) => (
                    <li key={tag.slug}>
                      <Link
                        href={`/topic/${tag.slug}`}
                        className="mono inline-flex min-h-11 items-center rounded-[2px] border border-field px-3 text-[12px] uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-white"
                      >
                        {tag.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-10 flex items-start gap-4 border-l-[6px] border-rbac-red bg-paper-raised p-6">
                <Avatar person={author} size={56} />
                <div>
                  <p className="kicker text-ink-soft">{author.role}</p>
                  <p className="headline mt-2 text-[28px] leading-none text-ink">
                    <Link href={`/author/${author.slug}`} className="underline-draw">
                      {author.name}
                    </Link>
                  </p>
                  <p className="meta mt-1 text-ink-soft" title={formatLongDate(article.publishedAt)}>
                    More stories by {author.name.split(' ')[0]} →
                  </p>
                </div>
              </div>
              <ShareRow url={url} title={article.title} className="mt-6" />
            </div>
          </div>
        </div>
        <aside className="lg:col-span-4" aria-label="Sidebar">
          <div className="sticky top-24 space-y-8">
            <OnAirWidget onAir={onAir} next={next} compact />
            <HouseAd size="mpu" />
            <div className="hidden lg:block">
              <h2 className="inline-block bg-ink px-3 py-1.5 text-[14px] font-medium text-white">Latest</h2>
              <ul className="divide-y divide-rule border-t-[3px] border-ink">
                {latest.map((story) => (
                  <li key={story._id}>
                    <StoryCard article={story} variant="compact" hideDek />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related-title" className="mt-24 bg-night py-20 text-white md:py-28" data-surface="night">
          <div className="site-container">
            <SectionHeader id="related-title" title="Related stories." label="Keep reading" tone="dark" />
            <ul className="mt-12 grid grid-cols-1 border-l border-t border-night-rule md:grid-cols-3">
              {related.map((story) => (
                <li key={story._id} className="border-b border-r border-night-rule p-5">
                  <StoryCard article={story} tone="dark" />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {nextStory && (
        <Link href={`/${nextStory.section}/${nextStory.slug}`} prefetch data-surface="red" className="group block bg-rbac-red text-white">
          <div className="site-container flex flex-wrap items-end justify-between gap-6 py-12 md:py-16">
            <div>
              <p className="kicker text-white">Next story</p>
              <p className="headline mt-3 max-w-4xl text-[32px] leading-[1.0] md:text-[52px]">
                <span className="underline-draw [background-image:linear-gradient(#fff,#fff)]">{nextStory.title}</span>
              </p>
            </div>
            <ArrowButton decorative variant="white">
              Read next
            </ArrowButton>
          </div>
        </Link>
      )}

      <JsonLd data={articleJsonLd(article)} />
      <JsonLd
        data={breadcrumbJsonLd([{ name: sectionLabel, path: `/${article.section}` },
          { name: article.title, path },
        ])}
      />
    </article>
  )
}
