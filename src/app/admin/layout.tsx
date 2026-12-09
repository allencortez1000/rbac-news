import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: { default: 'Admin', template: '%s · RBAC News admin' },
  robots: { index: false, follow: false },
}

/** The newsroom's admin: sign-in at /admin/login, the rest behind it (the (panel) folder). */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-paper text-ink">{children}</div>
}
