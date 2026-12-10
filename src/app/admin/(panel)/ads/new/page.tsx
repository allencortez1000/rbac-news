import type { Metadata } from 'next'
import Link from 'next/link'
import { requireAdmin } from '@/lib/admin/session'
import { usingNetlifyBlobs } from '@/lib/admin/store'
import { NETLIFY_VIDEO_MAX_BYTES, VIDEO_MAX_BYTES } from '@/lib/admin/uploads'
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
        maxVideoBytes={usingNetlifyBlobs() ? NETLIFY_VIDEO_MAX_BYTES : VIDEO_MAX_BYTES}
      />
    </>
  )
}
