import Link from 'next/link'
import { NextStudio } from 'next-sanity/studio'
import config from '../../../../sanity.config'
import { projectId } from '@/sanity/env'

export const dynamic = 'force-static'

export { metadata, viewport } from 'next-sanity/studio'

/**
 * Sanity Studio at /studio, for a site that uses Sanity. Without a project ID next.config.ts sends
 * /studio to the site's own admin (/admin); this note is only a fallback.
 */
export default function StudioPage() {
  if (!projectId) {
    return (
      <main className="site-container min-h-screen py-20">
        <p className="kicker text-ink-soft">RBAC News admin</p>
        <h1 className="headline mt-2 text-[44px] leading-[0.95] text-ink md:text-[72px]">The admin is at /admin.</h1>
        <p className="mt-6 text-[17px]">
          <Link href="/admin" className="underline underline-offset-4">
            Go to the admin
          </Link>
        </p>
      </main>
    )
  }
  return <NextStudio config={config} />
}
