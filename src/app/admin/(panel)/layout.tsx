import Link from 'next/link'
import type { ReactNode } from 'react'
import { Logo } from '@/components/ui/Logo'
import { requireAdmin } from '@/lib/admin/session'
import { usingSanity } from '@/lib/content'
import { signOut } from '../actions'
import { quietButtonClass } from '../ui'
import { AdminNav } from './AdminNav'
import { BusyHost } from './BusyDialog'

/** Everything in the admin but the sign-in page: signed-in people only. */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const user = await requireAdmin()
  return (
    <>
      {/* Stays at the top while the page scrolls, like the site's header (see data-admin-header in globals.css). */}
      <header data-surface="night" data-admin-header className="sticky top-0 z-40 bg-night text-white">
        <div className="site-container flex min-h-16 flex-wrap items-center gap-x-6 gap-y-2 py-3">
          <Link href="/admin" className="flex items-center gap-3" aria-label="RBAC News admin: stories">
            <span className="md:hidden">
              <Logo variant="mark-white" height={28} />
            </span>
            <span className="hidden md:block">
              <Logo variant="white" height={40} />
            </span>
            <span className="kicker text-night-soft">Admin</span>
          </Link>
          {/* On a phone the tabs take the last row, under the logo and the buttons. */}
          <AdminNav className="max-md:order-last max-md:w-full" />
          <div className="ml-auto flex items-center gap-1">
            <a href="/" target="_blank" rel="noreferrer" className={`${quietButtonClass} text-night-soft hover:text-white`}>
              View site ↗
            </a>
            {/* Only from 1280 px wide, so that narrower screens keep the header on one row. */}
            <span className="hidden px-2.5 text-[14px] text-night-soft xl:inline">{user.name}</span>
            <form action={signOut}>
              <button type="submit" className={`${quietButtonClass} border border-night-rule text-white hover:border-white`}>
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      {usingSanity && (
        <p className="site-container pt-6 text-[15px] text-ink-soft">
          This site reads its stories from Sanity (NEXT_PUBLIC_SANITY_PROJECT_ID is set), so changes made here do not show on it. Use the Studio at /studio.
        </p>
      )}
      <main className="site-container pb-20 pt-8 md:pt-10">{children}</main>
      {/* The window over the page while a change is being made: here, so that it stays up while one page gives way to the next. */}
      <BusyHost />
    </>
  )
}
