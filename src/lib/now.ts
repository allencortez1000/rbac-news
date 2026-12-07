/**
 * The site's clock. NEXT_PUBLIC_RBAC_FIXED_NOW freezes it, on the server and in the browser,
 * so visual tests render the same dates and the same "on air" program every time.
 */
export function currentTime(): Date {
  const fixed = process.env.NEXT_PUBLIC_RBAC_FIXED_NOW
  return fixed ? new Date(fixed) : new Date()
}
