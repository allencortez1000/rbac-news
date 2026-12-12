import type { Metadata } from 'next'
import Link from 'next/link'
import { requireAdmin } from '@/lib/admin/session'
import { listStories } from '@/lib/admin/data'
import { fiveToday, storyFormValues } from '@/lib/admin/stories'
import { getAuthors } from '@/lib/content'
import { currentTime } from '@/lib/now'
import { isSection } from '@/lib/sections'
import { StoryForm } from '../StoryForm'

export const metadata: Metadata = { title: 'New story' }

export default async function NewStoryPage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  await requireAdmin()
  const { section } = await searchParams
  const [authors, stories] = await Promise.all([getAuthors(), listStories()])
  return (
    <>
      <Link href="/admin" className="kicker text-ink-soft hover:text-ink">
        ← Stories
      </Link>
      <h1 className="headline mt-3 text-[40px] leading-[1] md:text-[52px]">New story</h1>
      <StoryForm
        values={storyFormValues(null, authors, section && isSection(section) ? section : 'news')}
        authors={authors.map(({ slug, name }) => ({ slug, name }))}
        fiveToday={fiveToday(stories, null, currentTime())}
      />
    </>
  )
}
