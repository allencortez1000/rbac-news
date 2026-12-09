/**
 * Who is signed in to the admin, from the signed cookie (see ./auth). Every admin page and every
 * admin action calls requireAdmin() first.
 */
import { randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { signSession, verifySession } from './auth'
import { findAdminUser, type AdminUser } from './users'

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

/** The signed-in account, or null. */
export async function currentAdmin(): Promise<AdminUser | null> {
  const username = verifySession((await cookies()).get(COOKIE)?.value, sessionSecret())
  return username ? (findAdminUser(username) ?? null) : null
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
