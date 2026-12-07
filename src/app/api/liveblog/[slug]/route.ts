import { NextResponse } from 'next/server'
import { getAllArticles } from '@/lib/content'

export const dynamic = 'force-dynamic'

/** The updates of a live blog, polled every minute by the open page. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const article = (await getAllArticles()).find((a) => a.slug === slug && a.type === 'liveblog')
  if (!article) return NextResponse.json({ updates: [] }, { status: 404 })
  const updates = article.liveUpdates ?? []
  const newest = updates.reduce((latest, u) => (u.time > latest ? u.time : latest), '')
  return NextResponse.json({ updates, updatedAt: newest || article.updatedAt || article.publishedAt })
}
