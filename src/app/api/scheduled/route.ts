import { NextResponse } from 'next/server'
import { publishDueStories } from '@/lib/admin/data'
import { refreshSite } from '@/lib/admin/stories'
import { currentTime } from '@/lib/now'

export const dynamic = 'force-dynamic'

/**
 * Puts out the scheduled stories whose time has come (the head's review, R4) and refreshes the site
 * so they show at once. Supabase's cron calls it every minute while a story is due
 * (supabase/migrations/20261212160000_scheduled_stories.sql), and the admin's Stories page calls it
 * when it finds one late. It needs no key: it only does what is due anyway, and refreshes the site
 * only when a story went out.
 */
export async function POST() {
  try {
    const { published, skipped } = await publishDueStories(currentTime())
    if (published.length) refreshSite()
    return NextResponse.json({ published: published.length, skipped: skipped.length })
  } catch (error) {
    console.error('[scheduled] the scheduled stories could not be put out', error)
    return NextResponse.json({ error: 'The scheduled stories could not be put out.' }, { status: 500 })
  }
}
