import { StoryCard } from '@/components/cards/StoryCard'
import { Reveal } from '@/components/motion/Reveal'
import type { ArticleSummary } from '@/lib/content/types'

interface BigStoryProps {
  story: ArticleSummary
  /** The next stories, numbered from 02. */
  cells: ArticleSummary[]
}

/** The top stories under the banner: the big story and the next three, as numbered cells. */
export function BigStory({ story, cells }: BigStoryProps) {
  return (
    <section aria-label="Top stories" className="bg-night" data-surface="night">
      <ul className="grid grid-cols-1 border-b border-night-rule md:grid-cols-2 lg:grid-cols-4">
        {[story, ...cells].map((article, i) => (
          <Reveal key={article._id} as="li" index={i} className="border-t border-night-rule md:border-t-0 md:[&:nth-child(n+3)]:border-t lg:[&:nth-child(n+3)]:border-t-0">
            <StoryCard article={article} variant="cell" index={i + 1} as={i === 0 ? 'h2' : 'h3'} />
          </Reveal>
        ))}
      </ul>
    </section>
  )
}
