import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/admin/session'
import { readAdminStore, usingNetlifyBlobs } from '@/lib/admin/store'
import { NETLIFY_VIDEO_MAX_BYTES, VIDEO_MAX_BYTES } from '@/lib/admin/uploads'
import { formatDateTime } from '@/lib/dates'
import { AdForm } from '../AdForm'
import { DeleteAd } from '../DeleteAd'

export const metadata: Metadata = { title: 'Edit video' }

export default async function EditAdPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const { id } = await params
  const ad = (await readAdminStore()).ads.find((a) => a.id === id)
  if (!ad) notFound()
  return (
    <>
      <Link href="/admin/ads" className="kicker text-ink-soft hover:text-ink">
        ← Advertisers
      </Link>
      <h1 className="headline mt-3 max-w-[24ch] text-[34px] leading-[1.02] md:text-[44px]">{ad.advertiser}</h1>
      <p className="mt-3 text-[15px] text-ink-soft">
        Last saved {formatDateTime(ad.savedAt)} by {ad.savedBy}.
      </p>
      <AdForm
        values={{ id: ad.id, advertiser: ad.advertiser, title: ad.title === ad.advertiser ? '' : ad.title, description: ad.description ?? '', video: ad.video, poster: ad.poster, published: ad.published }}
        maxVideoBytes={usingNetlifyBlobs() ? NETLIFY_VIDEO_MAX_BYTES : VIDEO_MAX_BYTES}
      />
      <DeleteAd id={ad.id} name={ad.advertiser} />
    </>
  )
}
