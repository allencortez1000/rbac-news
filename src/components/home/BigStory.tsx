import { StoryCard } from '@/components/cards/StoryCard'
import { Reveal } from '@/components/motion/Reveal'
import type { ArticleSummary } from '@/lib/content/types'

interface BigStoryProps {
  story: ArticleSummary
  /** The next stories, numbered from 02. */
  cells: ArticleSummary[]
}

/** The top of the home page: the big story full-bleed, then the next three as numbered cells. */
export function BigStory({ story, cells }: BigStoryProps) {
  return (
    <section aria-label="The big story" className="bg-night" data-surface="night">
      <StoryCard article={story} variant="hero" priority as="h2" />
      <ul className="grid grid-cols-1 border-b border-night-rule md:grid-cols-3">
        {cells.map((article, i) => (
          <Reveal key={article._id} as="li" index={i} className="border-t border-night-rule md:border-t-0">
            <StoryCard article={article} variant="cell" index={i + 2} />
          </Reveal>
        ))}
      </ul>
    </section>
  )
}
