import { NextResponse } from 'next/server'
import { getFacebookLive, type StudioReader } from '@/lib/facebook-live'
import { projectId } from '@/sanity/env'

export const dynamic = 'force-dynamic'

/** The address an editor set in the Studio's Live status, when the site uses Sanity. */
const readStudio: StudioReader | undefined = projectId
  ? async () => (await import('@/lib/content/sanity')).studioFacebookLive()
  : undefined

/** Whether RBAC News is live on Facebook, for the Live page, the home banner and the mini player. */
export async function GET() {
  return NextResponse.json(await getFacebookLive(readStudio), {
    headers: {
      // Every open page asks every two minutes: the CDN answers most of them.
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Netlify-CDN-Cache-Control': 'public, s-maxage=30, stale-while-revalidate=30',
    },
  })
}
