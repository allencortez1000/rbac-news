import { NextResponse } from 'next/server'
import { getLiveStatus, getOnAir } from '@/lib/content'
import { LIVE_STATUS_SECONDS } from '@/lib/live-status'
import { currentTime } from '@/lib/now'

export const dynamic = 'force-dynamic'

/**
 * What is streaming and what is on the radio, for the live band, the banner and the corner player.
 * The answer is the same for every visitor, so the CDN keeps one for LIVE_STATUS_SECONDS (30) in its
 * shared ("durable") cache: the server makes it about twice a minute however many pages are open,
 * instead of once for every page at every check (each run of the server costs Netlify credits).
 * Without stale-while-revalidate, an answer is never older than that.
 */
export async function GET() {
  const [live, { onAir, next }] = await Promise.all([getLiveStatus(), getOnAir()])
  return NextResponse.json(
    {
      isLive: live.isLive,
      platform: live.platform,
      title: live.title,
      youtubeUrl: live.youtubeUrl,
      seasonal: live.seasonal,
      onAir: onAir ? { title: onAir.program.title, slug: onAir.program.slug, until: onAir.slot.end } : null,
      next: next ? { title: next.program.title, slug: next.program.slug, startsAt: next.startsAt } : null,
      // When the server made this answer: up to LIVE_STATUS_SECONDS before it is read, through the CDN.
      checkedAt: currentTime().toISOString(),
    },
    {
      headers: {
        // Browsers ask each time; the CDN answers (Netlify ignores the no-cache of the pages' fetch).
        'Cache-Control': 'public, max-age=0, must-revalidate',
        'Netlify-CDN-Cache-Control': `public, durable, s-maxage=${LIVE_STATUS_SECONDS}`,
      },
    },
  )
}
