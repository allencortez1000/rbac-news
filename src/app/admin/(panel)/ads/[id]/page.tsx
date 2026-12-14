import type { Metadata } from 'next'
import Link from 'next/link'
import { requireAdmin } from '@/lib/admin/session'
import { listAds, usingSupabase, videoMaxBytes } from '@/lib/admin/data'
import { formatDateTime } from '@/lib/dates'
import { Gone } from '../../Gone'
import { AdForm } from '../AdForm'
import { DeleteAd } from '../DeleteAd'

export const metadata: Metadata = { title: 'Edit video' }

export default async function EditAdPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const { id } = await params
  const ad = (await listAds()).find((a) => a.id === id)
  if (!ad) return <Gone what="video" list="/admin/ads" listName="Advertisers" />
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
        maxVideoBytes={videoMaxBytes()}
        direct={usingSupabase()}
      />
      <DeleteAd id={ad.id} name={ad.advertiser} />
    </>
  )
}
