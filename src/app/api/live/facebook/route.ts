import { NextResponse } from 'next/server'
import { getFacebookLive, type StudioReader } from '@/lib/facebook-live'
import { projectId } from '@/sanity/env'

export const dynamic = 'force-dynamic'

/** The address an editor set: in Sanity's Live status when the site uses Sanity, otherwise in the admin's Facebook live page. */
const readStudio: StudioReader = projectId
  ? async () => (await import('@/lib/content/sanity')).studioFacebookLive()
  : async () => {
      const { readAdminStore } = await import('@/lib/admin/store')
      const live = (await readAdminStore()).live
      return live?.facebookUrl ? { url: live.facebookUrl, title: live.facebookTitle || null } : null
    }

/** Whether RBAC News is live on Facebook, for the Live page, the home banner and the mini player. */
export async function GET() {
  // Sanity is asked at most every 30 seconds; the admin's file, on this computer, every time.
  return NextResponse.json(await getFacebookLive(readStudio, projectId ? undefined : 0), {
    headers: {
      // Every open page asks every two minutes: the CDN answers most of them.
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Netlify-CDN-Cache-Control': 'public, s-maxage=30, stale-while-revalidate=30',
    },
  })
}
