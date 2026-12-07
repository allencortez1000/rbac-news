import Image from 'next/image'
import Link from 'next/link'
import { StoryKicker, StoryMeta, type Tone } from '@/components/cards/StoryCard'
import { Reveal } from '@/components/motion/Reveal'
import { ArrowButton } from '@/components/ui/ArrowButton'
import { cx } from '@/lib/cx'
import { objectPosition } from '@/lib/image-loader'
import { SECTION_LABELS, type Section } from '@/lib/sections'
import type { ArticleSummary, ImageRef } from '@/lib/content/types'
import { SectionHeader } from '@/components/ui/SectionHeader'

/** The home page's eyebrow, intro and surface for each section. */
export const DESKS: Record<Section, { label: string; intro: string; tone: Tone }> = {
  news: {
    label: 'News desk',
    intro: 'Local government, weather, prices and health: the stories that shape Zambales, Bataan and the Philippines.',
    tone: 'light',
  },
  entertainment: { label: 'Culture', intro: 'Film, music, television, food and the stage, from Central Luzon and beyond.', tone: 'dark' },
  sports: { label: 'Sports desk', intro: 'Provincial leagues, marathons, pools and pitches, with results and the people behind them.', tone: 'light' },
}

interface SectionShowcaseProps {
  section: Section
  lead: ArticleSummary
  /** Listed under the lead in its panel. */
  list: ArticleSummary[]
  /** Cards beside the "All …" tile. */
  grid: ArticleSummary[]
  /** Number of stories in the section, for the tile. */
  total: number
  label?: string
  intro?: string
  tone?: Tone
}

const storyHref = (article: ArticleSummary) => `/${article.section}/${article.slug}`
const position = (image: ImageRef) => objectPosition(image as { hotspot?: { x: number; y: number } })

/** One section on the home page: a full-width lead photo with its story panel, then a red tile and two cards. */
export function SectionShowcase({
  section,
  lead,
  list,
  grid,
  total,
  label = DESKS[section].label,
  intro = DESKS[section].intro,
  tone = DESKS[section].tone,
}: SectionShowcaseProps) {
  const dark = tone === 'dark'
  const rule = dark ? 'border-night-rule' : 'border-rule'
  const image = lead.heroImage
  return (
    <section aria-labelledby={`home-${section}`} className={cx('py-20 md:py-32', dark ? 'bg-night text-white' : 'bg-paper text-ink')} data-surface={dark ? 'night' : undefined}>
      <div className="site-container">
        <SectionHeader id={`home-${section}`} title={`${SECTION_LABELS[section]}.`} label={label} intro={intro} tone={tone} />
      </div>
      <div className="mt-12 md:mt-16">
        <div className="relative">
          <Link href={storyHref(lead)} prefetch={false} className="group relative block" tabIndex={-1} aria-hidden="true">
            <div className="media-zoom relative aspect-[4/3] w-full overflow-hidden bg-night md:aspect-[16/9] lg:aspect-auto lg:h-[720px]">
              {image?.url && <Image src={image.url} alt="" fill sizes="100vw" className="object-cover" style={{ objectPosition: position(image) }} />}
              <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/45" />
              <p className="headline absolute left-5 top-5 text-[30px] leading-none text-white md:left-8 md:top-8 md:text-[44px]">{lead.kicker}</p>
              <p className="meta absolute bottom-5 left-5 text-white md:bottom-8 md:left-8">By {lead.author.name}</p>
            </div>
          </Link>
          <div className="lg:absolute lg:bottom-6 lg:right-6 lg:top-6 lg:w-[420px]">
            <div className={cx('relative flex h-full flex-col p-6 md:p-8', dark ? 'bg-night-raised' : 'bg-paper-raised')}>
              <p className={cx('kicker', dark ? 'text-night-soft' : 'text-ink-soft')}>Lead story:</p>
              <article className="group relative mt-4">
                <StoryKicker article={lead} tone={tone} />
                <h3 className={cx('headline mt-3 text-[28px] leading-[1.02] md:text-[34px]', dark ? 'text-white' : 'text-ink')}>
                  <Link href={storyHref(lead)} prefetch={false}>
                    <span className="underline-draw">{lead.title}</span>
                  </Link>
                </h3>
                <p className={cx('mt-3 text-[16px] leading-snug', dark ? 'text-night-soft' : 'text-ink-soft')}>{lead.dek}</p>
                <StoryMeta article={lead} tone={tone} className="mt-3" />
                <div className="mt-5">
                  <ArrowButton decorative variant={dark ? 'light' : 'white'}>
                    Read story
                  </ArrowButton>
                </div>
              </article>
              <ul className={cx('mt-8 border-t lg:mt-auto', rule)}>
                {list.map((article) => (
                  <li key={article._id} className={cx('group relative border-b py-4', rule)}>
                    <p className={cx('flex gap-3 text-[16px] leading-snug', dark ? 'text-white' : 'text-ink')}>
                      <span className="mt-[3px] h-[14px] w-[2px] shrink-0 bg-rbac-red" aria-hidden="true" />
                      <Link href={storyHref(article)} prefetch={false} className="after:absolute after:inset-0">
                        <span className="underline-draw">{article.title}</span>
                      </Link>
                    </p>
                    <StoryMeta article={article} tone={tone} className="mt-1.5 pl-[14px]" />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <div className={cx('grid grid-cols-1 border-b md:grid-cols-2 lg:grid-cols-3', rule)}>
          <div
            data-surface="red"
            className="flex min-h-[200px] flex-col justify-between bg-rbac-red p-6 text-white md:col-span-2 md:min-h-[240px] lg:col-span-1"
          >
            <div>
              <p className="headline text-[26px] leading-tight md:text-[30px]">All {section}</p>
              <p className="meta mt-2 text-white">{total} stories</p>
            </div>
            <ArrowButton href={`/${section}`} variant="white" className="mt-6 self-start">
              More {section}
            </ArrowButton>
          </div>
          {grid.map((article, i) => (
            <Reveal key={article._id} index={i + 1} className={cx('border-t md:odd:border-l lg:border-l lg:border-t-0', rule)}>
              <article className="group relative flex h-full gap-5 p-5 md:p-6">
                <div className="media-zoom relative aspect-[4/5] w-28 shrink-0 overflow-hidden bg-rule md:w-40">
                  {article.heroImage?.url && (
                    <Image src={article.heroImage.url} alt="" fill sizes="160px" className="object-cover" style={{ objectPosition: position(article.heroImage) }} />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <h3 className={cx('text-[18px] font-medium leading-snug tracking-[-0.01em]', dark ? 'text-white' : 'text-ink')}>
                    <Link href={storyHref(article)} prefetch={false} className="after:absolute after:inset-0">
                      <span className="underline-draw">{article.title}</span>
                    </Link>
                  </h3>
                  <div className="mt-3">
                    <ArrowButton decorative variant={dark ? 'light' : 'white'}>
                      Read
                    </ArrowButton>
                  </div>
                  <StoryMeta article={article} tone={tone} className="mt-auto pt-4" />
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
