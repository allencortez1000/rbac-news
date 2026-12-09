import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Logo } from '@/components/ui/Logo'
import { SIGN_IN_NOT_SET_UP, currentAdmin, sessionConfigured } from '@/lib/admin/session'
import { errorClass } from '../ui'
import { LoginForm } from './LoginForm'

export const metadata: Metadata = { title: 'Sign in' }

export default async function LoginPage() {
  if (await currentAdmin()) redirect('/admin')
  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-16">
      <div className="w-full max-w-[440px]">
        <Link href="/" aria-label="RBAC News home" className="inline-block">
          <Logo height={40} />
        </Link>
        <div className="mt-10 rounded-[3px] border border-rule bg-paper-raised p-6 md:p-8">
          <p className="kicker text-ink-soft">RBAC News admin</p>
          <h1 className="headline mt-2 text-[38px] leading-[1] text-ink">Sign in</h1>
          <p className="mt-3 text-[15px] leading-snug text-ink-soft">For the newsroom: post stories and put the Facebook live on the site.</p>
          {!sessionConfigured() && (
            <p role="alert" className={`${errorClass} mt-6`}>
              {SIGN_IN_NOT_SET_UP}
            </p>
          )}
          <LoginForm />
        </div>
        <p className="mt-6 text-[14px] text-ink-soft">
          <Link href="/" className="underline-offset-4 hover:text-ink hover:underline">
            ← Back to the site
          </Link>
        </p>
      </div>
    </main>
  )
}
