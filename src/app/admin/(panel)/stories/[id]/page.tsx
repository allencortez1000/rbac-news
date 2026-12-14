import type { Metadata } from 'next'
import Link from 'next/link'
import { requireAdmin } from '@/lib/admin/session'
import { listStories } from '@/lib/admin/data'
import { fiveToday, storyFormValues, upcomingStories } from '@/lib/admin/stories'
import { getAuthors } from '@/lib/content'
import { formatDateTime, formatWhen } from '@/lib/dates'
import { currentTime } from '@/lib/now'
import { Gone } from '../../Gone'
import { DeleteStory } from '../DeleteStory'
import { StoryForm } from '../StoryForm'

export const metadata: Metadata = { title: 'Edit story' }

export default async function EditStoryPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const { id } = await params
  const stories = await listStories()
  const story = stories.find((s) => s.article._id === decodeURIComponent(id))
  if (!story) return <Gone what="story" list="/admin" listName="Stories" />
  const authors = await getAuthors()
  const a = story.article
  return (
    <>
      <Link href="/admin" className="kicker text-ink-soft hover:text-ink">
        ← Stories
      </Link>
      <h1 className="headline mt-3 max-w-[24ch] text-[34px] leading-[1.02] md:text-[44px]">{a.title}</h1>
      <p className="mt-3 text-[15px] text-ink-soft">
        {story.savedAt ? `Last saved ${formatDateTime(story.savedAt)} by ${story.savedBy}.` : 'Came with the site; not changed here yet.'}{' '}
        {story.published && (
          <a href={`/${a.section}/${a.slug}`} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-ink">
            See it on the site ↗
          </a>
        )}
        {story.schedule === 'scheduled' && `It goes out by itself ${formatWhen(a.publishedAt, currentTime(), true)}.`}
        {story.schedule === 'skipped' && 'An hourly filler that stayed out: another story went out in the hour before its time.'}
      </p>
      <StoryForm
        values={storyFormValues(story, authors)}
        authors={authors.map(({ slug, name }) => ({ slug, name }))}
        fiveToday={fiveToday(stories, a._id, currentTime())}
        upcoming={upcomingStories(stories)
          .filter((s) => s.article._id !== a._id)
          .map((s) => ({ id: s.article._id, title: s.article.title, when: formatWhen(s.article.publishedAt, currentTime()), filler: s.filler }))}
      />
      <DeleteStory id={a._id} title={a.title} builtIn={story.origin !== 'new'} />
    </>
  )
}
