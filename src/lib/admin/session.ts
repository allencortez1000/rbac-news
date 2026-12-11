/**
 * Who is signed in to the admin, from the signed cookie (see ./auth). Every admin page and every
 * admin action calls requireAdmin() first.
 */
import { randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { signSession, verifySession } from './auth'
import { findAccount } from './data'
import type { AdminUser } from './users'

/** The account, asked once per request (the layout and the page both check). */
const account = cache((username: string) => findAccount(username))

const COOKIE = 'rbac_admin'
/** Twelve hours: a working day, then sign in again. */
const SESSION_SECONDS = 12 * 60 * 60

const globalForSecret = globalThis as typeof globalThis & { rbacAdminSecret?: string }

/**
 * ADMIN_SESSION_SECRET signs the cookie. Without it, a secret made when the server starts is
 * used: sign-ins then end when the server restarts, and on a host that runs several copies of
 * the server (Netlify) they may end at any time. It is kept on globalThis so that reloading code
 * in development does not sign everyone out.
 */
function sessionSecret(): string {
  const set = process.env.ADMIN_SESSION_SECRET?.trim()
  if (set) return set
  globalForSecret.rbacAdminSecret ??= randomBytes(32).toString('base64url')
  return globalForSecret.rbacAdminSecret
}

/**
 * False on a production server without ADMIN_SESSION_SECRET. Netlify runs many short-lived copies
 * of the server, each with its own made-up secret, so a sign-in would end at the next page: the
 * sign-in page says what to set instead (seen on rbac-news.netlify.app, December 2026).
 */
export function sessionConfigured(): boolean {
  return Boolean(process.env.ADMIN_SESSION_SECRET?.trim()) || process.env.NODE_ENV !== 'production'
}

/** Said on the sign-in page, and to a sign-in, while sessionConfigured() is false. */
export const SIGN_IN_NOT_SET_UP =
  'Sign-in is not set up on this server yet: you would be signed out at the next page. Add ADMIN_SESSION_SECRET (any long random text) to the site’s environment variables (on Netlify: Site configuration → Environment variables), then deploy again.'

/** The signed-in account, or null. An account deleted since the sign-in signs its person out. */
export async function currentAdmin(): Promise<AdminUser | null> {
  const username = verifySession((await cookies()).get(COOKIE)?.value, sessionSecret())
  return username ? ((await account(username)) ?? null) : null
}

/** The signed-in account; anyone else is sent to the sign-in page. */
export async function requireAdmin(): Promise<AdminUser> {
  const user = await currentAdmin()
  if (!user) redirect('/admin/login')
  return user
}

export async function startSession(user: AdminUser): Promise<void> {
  ;(await cookies()).set(COOKIE, signSession(user.username, sessionSecret(), SESSION_SECONDS), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/admin',
    maxAge: SESSION_SECONDS,
  })
}

export async function endSession(): Promise<void> {
  ;(await cookies()).delete({ name: COOKIE, path: '/admin' })
}
