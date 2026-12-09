import type { Metadata } from 'next'
import type { Article, ArticleSummary } from './content/types'
import { SECTION_LABELS } from './sections'
import { SITE_NAME, SITE_URL, absoluteUrl } from './site'

/** The generated share card for a title (and an optional kicker): /api/og?title=…&kicker=… */
export function ogImagePath(params: { title: string; kicker?: string }): string {
  return `/api/og?${new URLSearchParams(params.kicker ? { title: params.title, kicker: params.kicker } : { title: params.title })}`
}

/** The same card as an absolute URL. */
export function ogImageUrl(params: { title: string; kicker?: string }): string {
  return absoluteUrl(ogImagePath(params))
}

interface PageMetadataInput {
  title: string
  description: string
  /** Site path of the page, e.g. "/about". */
  path: string
  /** Share image URL; defaults to the generated card for the title. */
  image?: string
}

/**
 * Title, description, canonical URL and share cards for a page. Open Graph and Twitter are
 * spelled out in full because a page's objects replace the layout's instead of merging with them.
 */
export function pageMetadata({ title, description, path, image }: PageMetadataInput): Metadata {
  const shareImage = image ?? ogImagePath({ title })
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: SITE_NAME,
      locale: 'en_PH',
      type: 'website',
      images: [{ url: shareImage, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [shareImage] },
  }
}

/** A fixed-size crop of an Unsplash or Sanity image, for share cards, feeds and structured data. */
export function croppedImageUrl(src: string, width: number, height: number): string {
  let url: URL
  try {
    url = new URL(src)
  } catch {
    return absoluteUrl(src)
  }
  url.searchParams.set('w', String(width))
  url.searchParams.set('h', String(height))
  url.searchParams.set('fit', 'crop')
  if (!url.searchParams.has('crop')) url.searchParams.set('crop', 'entropy')
  url.searchParams.set('auto', 'format')
  url.searchParams.set('q', '72')
  return url.toString()
}

/** schema.org BreadcrumbList. "Home" is added in front of the trail. */
export function breadcrumbJsonLd(trail: { name: string; path: string }[]) {
  const crumbs = [{ name: 'Home', item: `${SITE_URL}/` }, ...trail.map((t) => ({ name: t.name, item: absoluteUrl(t.path) }))]
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({ '@type': 'ListItem', position: index + 1, name: crumb.name, item: crumb.item })),
  }
}

/** schema.org ItemList of the stories listed on a page. */
export function itemListJsonLd(name: string, articles: ArticleSummary[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    itemListElement: articles.map((article, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: absoluteUrl(`/${article.section}/${article.slug}`),
      name: article.title,
    })),
  }
}

/** schema.org NewsArticle, or LiveBlogPosting with its updates for a live story. */
export function articleJsonLd(article: Article) {
  const url = absoluteUrl(`/${article.section}/${article.slug}`)
  const modified = article.updatedAt ?? article.publishedAt
  const image = article.heroImage?.url
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': article.type === 'liveblog' ? 'LiveBlogPosting' : 'NewsArticle',
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    headline: article.title,
    description: article.dek,
    // 16:9, 4:3 and 1:1 where the image host can crop; a local file is listed once.
    image: image ? [...new Set([croppedImageUrl(image, 1200, 675), croppedImageUrl(image, 1200, 900), croppedImageUrl(image, 1200, 1200)])] : undefined,
    datePublished: article.publishedAt,
    dateModified: modified,
    // A story signed by the newsroom, not a reporter, is by the organisation.
    author: [{ '@type': article.author.role === 'Newsroom' ? 'Organization' : 'Person', name: article.author.name, url: absoluteUrl(`/author/${article.author.slug}`) }],
    publisher: {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/brand/logo-512.png` },
    },
    articleSection: SECTION_LABELS[article.section],
    keywords: article.tags.map((t) => t.name).join(', '),
    inLanguage: 'en-PH',
    isAccessibleForFree: true,
  }
  if (article.type === 'liveblog') {
    data.coverageStartTime = article.publishedAt
    data.coverageEndTime = modified
    data.liveBlogUpdate = (article.liveUpdates ?? []).map((u) => ({ '@type': 'BlogPosting', headline: u.title, datePublished: u.time }))
  }
  return data
}
