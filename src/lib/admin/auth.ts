/**
 * Passwords and the admin's sign-in cookie. Node's crypto only, no other import, so the tests can
 * load this file as it is (tests/admin.test.mjs).
 *
 * - A password is kept as an scrypt hash, "scrypt:<salt>:<hash>", never as text.
 * - The cookie holds the username and an expiry time, signed with HMAC-SHA256: it cannot be
 *   changed or made up without the secret.
 */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const KEY_LENGTH = 64

export function hashPassword(password: string): string {
  const salt = randomBytes(16)
  return `scrypt:${salt.toString('base64url')}:${scryptSync(password, salt, KEY_LENGTH).toString('base64url')}`
}

// Compared against when the username is unknown, so a wrong username takes as long as a wrong password.
const DUMMY_HASH = hashPassword(randomBytes(12).toString('base64url'))

/** True when `password` matches `stored`, a hash made by hashPassword. Undefined `stored`: always false, in the same time. */
export function verifyPassword(password: string, stored: string | undefined): boolean {
  const [scheme, salt, hash] = (stored ?? DUMMY_HASH).split(':')
  if (scheme !== 'scrypt' || !salt || !hash) return false
  const expected = Buffer.from(hash, 'base64url')
  const actual = scryptSync(password, Buffer.from(salt, 'base64url'), expected.length)
  return timingSafeEqual(actual, expected) && stored !== undefined
}

const sign = (payload: string, secret: string) => createHmac('sha256', secret).update(payload).digest('base64url')

/** A signed token for `username`, valid for `seconds`. */
export function signSession(username: string, secret: string, seconds: number, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ u: username, exp: Math.floor(now / 1000) + seconds })).toString('base64url')
  return `${payload}.${sign(payload, secret)}`
}

/** The username in a token signed with `secret`, or null when it is missing, changed, made up or expired. */
export function verifySession(token: string | undefined, secret: string, now = Date.now()): string | null {
  if (!token) return null
  const [payload, signature, extra] = token.split('.')
  if (!payload || !signature || extra !== undefined) return null
  const expected = Buffer.from(sign(payload, secret))
  const given = Buffer.from(signature)
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  try {
    const { u, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { u?: unknown; exp?: unknown }
    if (typeof u !== 'string' || typeof exp !== 'number' || exp * 1000 <= now) return null
    return u
  } catch {
    return null
  }
}
