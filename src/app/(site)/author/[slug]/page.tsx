import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Avatar } from '@/components/ui/Avatar'
import { SectionFeed } from '@/components/feed/SectionFeed'
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo'
import { JsonLd } from '@/components/site/StructuredData'
import { SocialIcon, socialLabel } from '@/components/ui/SocialIcon'
import { getArticles, getAuthor, getAuthors } from '@/lib/content'
import { SITE_URL, absoluteUrl } from '@/lib/site'

interface AuthorPageProps {
  params: Promise<{ slug: string }>
}

export async function generateStaticParams() {
  return (await getAuthors()).map((author) => ({ slug: author.slug }))
}

export async function generateMetadata({ params }: AuthorPageProps): Promise<Metadata> {
  const author = await getAuthor((await params).slug)
  if (!author) return {}
  return pageMetadata({ title: author.name, description: author.bio, path: `/author/${author.slug}` })
}

export default async function AuthorPage({ params }: AuthorPageProps) {
  const author = await getAuthor((await params).slug)
  if (!author) notFound()
  const { items, total } = await getArticles({ author: author.slug, limit: 9 })
  const path = `/author/${author.slug}`
  return (
    <div className="site-container py-10">
      <header className="grid grid-cols-1 gap-6 border-b border-rule pb-8 md:grid-cols-12">
        <div className="md:col-span-2">
          <Avatar person={author} size={112} />
        </div>
        <div className="md:col-span-7">
          <p className="kicker text-ink-soft">{author.role}</p>
          <h1 className="headline mt-2 text-[44px] leading-[0.95] text-ink md:text-[72px]">{author.name}</h1>
          {author.bio && <p className="dek mt-4 max-w-xl">{author.bio}</p>}
          {author.socials.length > 0 && (
            <ul className="mt-5 flex gap-2" aria-label={`${author.name} on social media`}>
              {author.socials.map((social) => (
                <li key={social.url}>
                  <a
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={socialLabel(social.platform)}
                    className="grid h-11 w-11 place-items-center rounded-[3px] border border-rule text-ink transition-colors hover:border-ink"
                  >
                    <SocialIcon platform={social.platform} size={18} />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="meta self-end text-ink-soft md:col-span-3 md:text-right">{total} stories</p>
      </header>
      <div className="mt-10">
        <SectionFeed author={author.slug} initial={items} total={total} />
      </div>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Person',
          name: author.name,
          jobTitle: author.role,
          description: author.bio,
          url: absoluteUrl(path),
          worksFor: { '@type': 'Organization', '@id': `${SITE_URL}/#organization` },
          sameAs: author.socials.map((social) => social.url),
        }}
      />
      <JsonLd data={breadcrumbJsonLd([{ name: author.name, path: path }])} />
    </div>
  )
}
