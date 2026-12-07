import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { SectionFeed } from '@/components/feed/SectionFeed'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo'
import { JsonLd } from '@/components/site/StructuredData'
import { getArticles, getTag, getTags } from '@/lib/content'

interface TopicPageProps {
  params: Promise<{ tag: string }>
}

export async function generateStaticParams() {
  return (await getTags()).map((tag) => ({ tag: tag.slug }))
}

export async function generateMetadata({ params }: TopicPageProps): Promise<Metadata> {
  const tag = await getTag((await params).tag)
  if (!tag) return {}
  return pageMetadata({ title: `${tag.name} stories`, description: `Every RBAC News story tagged ${tag.name}.`, path: `/topic/${tag.slug}` })
}

export default async function TopicPage({ params }: TopicPageProps) {
  const tag = await getTag((await params).tag)
  if (!tag) notFound()
  const { items, total } = await getArticles({ tag: tag.slug, limit: 9 })
  return (
    <div className="site-container py-8">
      <p className="kicker text-ink-soft">Topic</p>
      <SectionHeader as="h1" size="xl" title={tag.name} count={`${total} ${total === 1 ? 'story' : 'stories'}`} className="mt-2" />
      <div className="mt-10">
        <SectionFeed tag={tag.slug} initial={items} total={total} />
      </div>
      <JsonLd data={breadcrumbJsonLd([{ name: tag.name, path: `/topic/${tag.slug}` }])} />
    </div>
  )
}
