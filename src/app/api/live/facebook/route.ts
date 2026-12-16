import { NextResponse } from 'next/server'
import { getFacebookLive, type StudioReader } from '@/lib/facebook-live'
import { usingSupabase } from '@/lib/supabase/server'
import { projectId } from '@/sanity/env'

export const dynamic = 'force-dynamic'

/**
 * The address an editor set: in Sanity's Live status when the site uses Sanity, otherwise in the
 * admin's Live page (kept in the Supabase project, or without it in the admin's own store).
 */
const readStudio: StudioReader = projectId
  ? async () => (await import('@/lib/content/sanity')).studioFacebookLive()
  : usingSupabase()
    ? async () => (await import('@/lib/content/supabase')).supabaseFacebookLive()
    : async () => {
        const { readAdminStore } = await import('@/lib/admin/store')
        const live = (await readAdminStore()).live
        return live?.facebookUrl ? { url: live.facebookUrl, title: live.facebookTitle || null } : null
      }

/** Whether RBAC News is live on Facebook, for the Live page, the home banner and the mini player. */
export async function GET() {
  // Sanity is asked at most every 30 seconds. The admin's address is read every time: from
  // Supabase through Next.js's data cache (refreshed when the admin saves), or from its file.
  return NextResponse.json(await getFacebookLive(readStudio, projectId ? undefined : 0), {
    headers: {
      // Every open page asks every two minutes: the CDN answers most of them, from its shared (durable)
      // cache; without `durable` each of Netlify's edge servers kept its own copy, and most asks missed.
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=30, stale-while-revalidate=30',
    },
  })
}
