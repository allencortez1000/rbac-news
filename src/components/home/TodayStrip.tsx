import { StoryCard } from '@/components/cards/StoryCard'
import { Reveal } from '@/components/motion/Reveal'
import { cx } from '@/lib/cx'
import { manilaClock } from '@/lib/schedule'
import type { TodayStrip as Strip } from './todayPicks'

const dayFormat = new Intl.DateTimeFormat('en-PH', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Manila' })

/**
 * The strip under the banner: "5 things today", numbered 01 to 05, with today's date (see
 * selectToday). Five in a row on a wide screen, two then three on a tablet, one under the other
 * on a phone. Each cell's headline starts at the same height, whatever its kicker or summary.
 */
export function TodayStrip({ strip, now }: { strip: Strip; now: Date }) {
  if (!strip.items.length) return null
  return (
    <section aria-labelledby="today-title" className="bg-night text-white" data-surface="night">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-night-rule px-5 py-4 md:px-6">
        <h2 id="today-title" className="kicker marker text-white">
          {strip.allToday ? '5 things today' : 'Top stories'}
        </h2>
        {strip.allToday && (
          <p className="meta text-night-soft">
            <time dateTime={manilaClock(now).ymd}>{dayFormat.format(now)}</time>
          </p>
        )}
      </div>
      <ol className="grid grid-cols-1 border-b border-night-rule md:grid-cols-6 xl:grid-cols-5">
        {strip.items.map((article, i) => (
          <Reveal
            key={article._id}
            as="li"
            index={i}
            className={cx(
              i < 2 ? 'md:col-span-3' : 'md:col-span-2',
              'xl:col-span-1',
              i === 1 && 'border-t border-night-rule md:border-t-0',
              i >= 2 && 'border-t border-night-rule xl:border-t-0',
            )}
          >
            <StoryCard article={article} variant="cell" index={i + 1} as="h3" />
          </Reveal>
        ))}
      </ol>
    </section>
  )
}
