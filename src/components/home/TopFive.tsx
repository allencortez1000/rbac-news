import Link from 'next/link'
import { StoryMeta } from '@/components/cards/StoryCard'
import { Reveal } from '@/components/motion/Reveal'
import { ArrowButton } from '@/components/ui/ArrowButton'
import type { ArticleSummary } from '@/lib/content/types'
import { SectionHeader } from '@/components/ui/SectionHeader'

/** "5 things today": the desk's ranked list of the stories to know, as numbered rows. */
export function TopFive({
  items,
  id = 'top-five-title',
  title = '5 things today.',
  label = 'Today',
  intro = 'The five stories to know before the day gets going, picked by the RBAC News desk.',
  href,
}: {
  items: ArticleSummary[]
  /** The title's id: each list on a page needs its own. */
  id?: string
  title?: string
  label?: string
  intro?: string
  href?: string
}) {
  return (
    <section aria-labelledby={id} className="bg-paper py-20 md:py-32">
      <div className="site-container">
        <SectionHeader
          id={id}
          title={title}
          label={label}
          intro={intro}
          href={href}
          moreLabel="All news"
          count={`${items.length} ${items.length === 1 ? 'story' : 'stories'}`}
        />
        <ol className="mt-12 border border-rule md:mt-16">
          {items.map((article, i) => (
            <Reveal key={article._id} as="li" index={i} className="border-b border-rule last:border-b-0">
              <article className="group relative grid grid-cols-[56px_1fr] md:min-h-[150px] md:grid-cols-[88px_1fr_1fr_auto]">
                <span
                  className="mono grid h-14 w-14 place-items-center border-b border-r border-rule text-[15px] text-ink md:h-[88px] md:w-[88px] md:text-[18px]"
                  aria-hidden="true"
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className="px-4 py-4 md:px-8 md:py-6">
                  <p className="kicker marker text-ink-soft">{article.breaking ? 'Breaking' : article.kicker}</p>
                  <h3 className="headline mt-3 text-[26px] leading-[1.02] text-ink md:text-[38px]">
                    <Link href={`/${article.section}/${article.slug}`} prefetch={false} className="after:absolute after:inset-0">
                      <span className="sr-only">{i + 1}. </span>
                      <span className="underline-draw">{article.title}</span>
                    </Link>
                  </h3>
                </div>
                <div className="col-span-2 px-4 pb-5 md:col-span-1 md:px-6 md:py-7">
                  <p className="hidden text-[16px] leading-snug text-ink-soft md:block">{article.dek}</p>
                  <StoryMeta article={article} className="md:mt-3" />
                </div>
                <div className="hidden px-6 py-6 md:block">
                  <ArrowButton decorative variant="dark">
                    Read
                  </ArrowButton>
                </div>
              </article>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}
