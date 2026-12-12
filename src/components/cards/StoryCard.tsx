import Image from 'next/image'
import Link from 'next/link'
import type { ElementType, ReactNode } from 'react'
import { cx } from '@/lib/cx'
import { readTimeLabel } from '@/lib/dates'
import { objectPosition } from '@/lib/image-loader'
import type { ArticleSummary } from '@/lib/content/types'
import { ArrowButton } from '../ui/ArrowButton'
import { Timestamp } from '../ui/Timestamp'

export type Tone = 'light' | 'dark'

const isLive = (a: ArticleSummary) => a.type === 'liveblog'

function kickerColor(article: ArticleSummary, tone: Tone): string {
  const loud = article.breaking || isLive(article)
  if (tone === 'dark') return loud ? 'text-white' : 'text-night-soft'
  return loud ? 'text-ink' : 'text-ink-soft'
}

const headlineColor = (tone: Tone) => (tone === 'dark' ? 'text-white' : 'text-ink')

/** "By Marisol Dagohoy / 42 min ago / 1 min read" */
export function StoryMeta({ article, tone = 'light', className }: { article: ArticleSummary; tone?: Tone; className?: string }) {
  return (
    <p className={cx('meta flex flex-wrap items-center gap-x-2 gap-y-0.5', tone === 'dark' ? 'text-night-soft' : 'text-ink-soft', className)}>
      <span>By {article.author.name}</span>
      <span aria-hidden="true">/</span>
      <Timestamp iso={article.publishedAt} />
      <span aria-hidden="true">/</span>
      <span>{article.videoSeconds ? `${Math.max(1, Math.round(article.videoSeconds / 60))} min video` : readTimeLabel(article.readTime)}</span>
    </p>
  )
}

/** The kicker line: a red marker and the topic, "Breaking", or a live dot and "Live". */
export function StoryKicker({ article, tone = 'light', className }: { article: ArticleSummary; tone?: Tone; className?: string }) {
  const live = isLive(article)
  return (
    <p className={cx('kicker flex items-center', !live && 'marker', kickerColor(article, tone), className)}>
      {live && <span className="live-dot mr-2.5" style={{ width: 8, height: 8 }} aria-hidden="true" />}
      {article.breaking ? 'Breaking' : article.kicker}
    </p>
  )
}

export type StoryCardVariant = 'lead' | 'hero' | 'cell' | 'numbered' | 'compact' | 'row'

interface StoryCardProps {
  article: ArticleSummary
  variant?: StoryCardVariant
  /** Position in a ranked list (numbered, cell). */
  index?: number
  priority?: boolean
  className?: string
  hideDek?: boolean
  /** Heading element for the title. */
  as?: ElementType
  tone?: Tone
}

function Title({ as: Heading, className, children }: { as: ElementType; className: string; children: ReactNode }) {
  return <Heading className={className}>{children}</Heading>
}

export function StoryCard({ article, variant = 'lead', index, priority, className, hideDek, as = 'h3', tone = 'light' }: StoryCardProps) {
  const href = `/${article.section}/${article.slug}`
  const image = article.heroImage
  const position = objectPosition(image as { hotspot?: { x: number; y: number } })

  if (variant === 'hero') {
    return (
      <article className={cx('group relative bg-rbac-red pl-2 md:pl-2.5', className)}>
        <Link href={href} prefetch={false} className="block">
          <div className="hero-parallax relative h-[calc(100svh-var(--header-h)-44px)] max-h-[940px] min-h-[540px] w-full overflow-hidden bg-night">
            {image?.url && (
              <Image
                src={image.url}
                alt={image.alt}
                fill
                priority={priority}
                fetchPriority={priority ? 'high' : undefined}
                quality={62}
                sizes="100vw"
                className="object-cover"
                style={{ objectPosition: position }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10" aria-hidden="true" />
            <div className="absolute inset-x-0 bottom-0 px-5 pb-8 md:px-14 md:pb-14">
              <div className="grid grid-cols-1 items-end gap-6 text-white lg:grid-cols-12 lg:gap-10">
                <div className="relative lg:col-span-8">
                  <span className="absolute -left-[28px] top-[52px] hidden h-[84px] w-[34px] bg-rbac-red md:block md:-left-[66px]" aria-hidden="true" />
                  <StoryKicker article={article} tone="dark" />
                  <Title as={as} className="headline mt-4 text-[44px] leading-[0.95] md:text-[80px] xl:text-[104px]">
                    <span className="underline-draw">{article.title}</span>
                  </Title>
                </div>
                <div className="lg:col-span-4">
                  <p className="lead-text hidden text-white md:block">{article.dek}</p>
                  <StoryMeta article={article} tone="dark" className="mt-4 !text-white/80 max-md:min-h-[2lh]" />
                </div>
              </div>
            </div>
          </div>
        </Link>
      </article>
    )
  }

  if (variant === 'cell') {
    return (
      // The headline sits a fixed space under the number and the kicker, so headlines side by side
      // start at the same height; the byline keeps to the foot.
      <article className={cx('group relative flex h-full flex-col border-l-2 border-rbac-red px-5 py-6 md:min-h-[360px]', className)}>
        <span className="headline block text-[56px] leading-none text-white md:text-[72px]" aria-hidden="true">
          {String(index ?? 1).padStart(2, '0')}
        </span>
        <StoryKicker article={article} tone="dark" className="mt-3 min-w-0 whitespace-nowrap" />
        <Title as={as} className="mt-8 text-[19px] font-semibold leading-snug tracking-[-0.01em] text-white">
          <Link href={href} prefetch={false} className="after:absolute after:inset-0">
            <span className="underline-draw">{article.title}</span>
          </Link>
        </Title>
        {!hideDek && <p className="mt-2 line-clamp-4 text-[15.5px] leading-snug text-night-soft">{article.dek}</p>}
        <StoryMeta article={article} tone="dark" className="mt-auto pt-5" />
      </article>
    )
  }

  if (variant === 'numbered') {
    return (
      <article className={cx('group relative flex items-start gap-5 py-5 md:gap-8', className)}>
        <span className={cx('headline w-14 shrink-0 text-[56px] leading-[0.85] md:w-24 md:text-[88px]', headlineColor(tone))} aria-hidden="true">
          {index}
        </span>
        <div className="min-w-0 pt-1">
          <StoryKicker article={article} tone={tone} />
          <Title as={as} className={cx('headline mt-2 text-[24px] leading-[1.05] md:text-[32px]', headlineColor(tone))}>
            <Link href={href} prefetch={false} className="after:absolute after:inset-0">
              <span className="sr-only">{index}. </span>
              <span className="underline-draw">{article.title}</span>
            </Link>
          </Title>
          <StoryMeta article={article} tone={tone} className="mt-2" />
        </div>
      </article>
    )
  }

  if (variant === 'compact') {
    return (
      <article className={cx('group relative py-4', className)}>
        <StoryKicker article={article} tone={tone} />
        <Title as={as} className={cx('headline mt-2 text-[21px] leading-[1.1] tracking-[-0.025em] md:text-[22px]', headlineColor(tone))}>
          <Link href={href} prefetch={false} className="after:absolute after:inset-0">
            <span className="underline-draw">{article.title}</span>
          </Link>
        </Title>
        {!hideDek && <p className={cx('mt-1.5 hidden text-[15px] leading-snug md:block', tone === 'dark' ? 'text-night-soft' : 'text-ink-soft')}>{article.dek}</p>}
        <StoryMeta article={article} tone={tone} className="mt-2.5" />
      </article>
    )
  }

  if (variant === 'row') {
    return (
      <article className={cx('group relative flex items-start gap-4 py-4', className)}>
        <div className="min-w-0 flex-1">
          <StoryKicker article={article} tone={tone} />
          <Title as={as} className={cx('headline mt-2 text-[20px] leading-[1.1] tracking-[-0.025em] md:text-[22px]', headlineColor(tone))}>
            <Link href={href} prefetch={false} className="after:absolute after:inset-0">
              <span className="underline-draw">{article.title}</span>
            </Link>
          </Title>
          {!hideDek && <p className={cx('mt-1.5 hidden text-[15px] leading-snug md:block', tone === 'dark' ? 'text-night-soft' : 'text-ink-soft')}>{article.dek}</p>}
          <StoryMeta article={article} tone={tone} className="mt-2.5" />
        </div>
        {image?.url && (
          <div className="media-zoom relative aspect-[4/3] w-28 shrink-0 overflow-hidden bg-rule md:w-40">
            <Image src={image.url} alt="" fill sizes="(min-width: 768px) 160px, 112px" className="object-cover" style={{ objectPosition: position }} />
          </div>
        )}
      </article>
    )
  }

  return (
    <article className={cx('group relative flex h-full flex-col', className)}>
      {image?.url && (
        <div className="media-zoom relative aspect-[4/3] w-full overflow-hidden bg-rule">
          <Image
            src={image.url}
            alt=""
            fill
            priority={priority}
            sizes="(min-width: 1280px) 760px, (min-width: 768px) 60vw, 100vw"
            className="object-cover"
            style={{ objectPosition: position }}
          />
        </div>
      )}
      <div className="flex flex-1 flex-col pt-5">
        <StoryKicker article={article} tone={tone} />
        <Title as={as} className={cx('headline mt-2.5 text-[26px] leading-[1.02] md:text-[30px]', headlineColor(tone))}>
          <Link href={href} prefetch={false} className="after:absolute after:inset-0">
            <span className="underline-draw">{article.title}</span>
          </Link>
        </Title>
        {!hideDek && <p className={cx('mt-2.5 hidden text-[16px] leading-snug md:block', tone === 'dark' ? 'text-night-soft' : 'text-ink-soft')}>{article.dek}</p>}
        <StoryMeta article={article} tone={tone} className="mt-3" />
        <div className="mt-auto pt-5">
          <ArrowButton decorative variant={tone === 'dark' ? 'light' : 'dark'}>
            Read story
          </ArrowButton>
        </div>
      </div>
    </article>
  )
}
