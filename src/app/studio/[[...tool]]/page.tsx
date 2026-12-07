import { NextStudio } from 'next-sanity/studio'
import config from '../../../../sanity.config'
import { projectId } from '@/sanity/env'

export const dynamic = 'force-static'

export { metadata, viewport } from 'next-sanity/studio'

/** Sanity Studio at /studio. Without a project ID there is nothing to open, so explain the setup. */
export default function StudioPage() {
  if (!projectId) {
    return (
      <main className="site-container py-20">
        <p className="kicker text-ink-soft">Sanity Studio</p>
        <h1 className="headline mt-2 text-[44px] leading-[0.95] text-ink md:text-[72px]">The Studio is not connected yet.</h1>
        <div className="prose-editorial mt-8">
          <p>
            The site is running on its built-in sample content. To edit content here, create a project at sanity.io, then set{' '}
            <code>NEXT_PUBLIC_SANITY_PROJECT_ID</code> and <code>NEXT_PUBLIC_SANITY_DATASET</code> for this site and deploy again.
          </p>
          <p>
            In the Sanity project, add this site&rsquo;s address to the allowed CORS origins, with credentials allowed. The README lists every
            setting.
          </p>
        </div>
      </main>
    )
  }
  return <NextStudio config={config} />
}
