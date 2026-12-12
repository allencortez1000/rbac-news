import { NextResponse } from 'next/server'
import { getLiveStatus, getOnAir } from '@/lib/content'
import { currentTime } from '@/lib/now'

export const dynamic = 'force-dynamic'

/** What is streaming and what is on the radio, for the live band's 10-second poll. */
export async function GET() {
  const [live, { onAir, next }] = await Promise.all([getLiveStatus(), getOnAir()])
  return NextResponse.json({
    isLive: live.isLive,
    platform: live.platform,
    title: live.title,
    youtubeUrl: live.youtubeUrl,
    seasonal: live.seasonal,
    onAir: onAir ? { title: onAir.program.title, slug: onAir.program.slug, until: onAir.slot.end } : null,
    next: next ? { title: next.program.title, slug: next.program.slug, startsAt: next.startsAt } : null,
    checkedAt: currentTime().toISOString(),
  })
}
