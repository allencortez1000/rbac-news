import type { Metadata } from 'next'
import Link from 'next/link'
import { requireAdmin } from '@/lib/admin/session'
import { usingSupabase, videoMaxBytes } from '@/lib/admin/data'
import { AdForm } from '../AdForm'

export const metadata: Metadata = { title: 'Add a video' }

export default async function NewAdPage() {
  await requireAdmin()
  return (
    <>
      <Link href="/admin/ads" className="kicker text-ink-soft hover:text-ink">
        ← Advertisers
      </Link>
      <h1 className="headline mt-3 text-[40px] leading-[1] md:text-[52px]">Add a video</h1>
      <AdForm
        values={{ id: null, advertiser: '', title: '', description: '', video: null, poster: null, published: true }}
        maxVideoBytes={videoMaxBytes()}
        direct={usingSupabase()}
      />
    </>
  )
}
