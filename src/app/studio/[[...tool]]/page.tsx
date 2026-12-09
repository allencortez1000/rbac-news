import { NextStudio } from 'next-sanity/studio'
import config from '../../../../sanity.config'
import { projectId } from '@/sanity/env'

export const dynamic = 'force-static'

export { metadata, viewport } from 'next-sanity/studio'

/** The admin: Sanity Studio at /studio (and /admin). Without a project ID there is nothing to open, so explain the setup. */
export default function StudioPage() {
  if (!projectId) {
    return (
      <main className="site-container min-h-screen py-20">
        <p className="kicker text-ink-soft">RBAC News admin</p>
        <h1 className="headline mt-2 text-[44px] leading-[0.95] text-ink md:text-[72px]">The admin is not connected yet.</h1>
        <div className="prose-editorial mt-8">
          <p>
            The site is showing its built-in content, from rbacnews.com. The admin (Sanity Studio), where the newsroom posts stories
            and sets the Facebook live, opens here once the site has its own Sanity project:
          </p>
          <ol>
            <li>Create a free project at sanity.io/manage.</li>
            <li>
              Set <code>NEXT_PUBLIC_SANITY_PROJECT_ID</code> and <code>NEXT_PUBLIC_SANITY_DATASET</code> for this site (in{' '}
              <code>.env.local</code>, and in Netlify followed by a new deploy).
            </li>
            <li>Add this site&rsquo;s address to the project&rsquo;s CORS origins, with credentials allowed.</li>
          </ol>
          <p>The Admin section of the README lists every step, including copying the current stories into the admin.</p>
        </div>
      </main>
    )
  }
  return <NextStudio config={config} />
}
