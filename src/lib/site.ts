/** Public address of the site, without a trailing slash. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://rbac-news.netlify.app').replace(/\/$/, '')

export const SITE_NAME = 'RBAC News'
/** The line on the official site's banner. */
export const SITE_TAGLINE = 'Uncovering truth. Delivering stories.'
export const SITE_TITLE = `${SITE_NAME}: ${SITE_TAGLINE}`
/** Default description for pages that do not set their own: the official site's own. */
export const SITE_DEFAULT_DESCRIPTION =
  'Stay informed with RBAC News: latest news, inspiring stories, and engaging entertainment tailored for your everyday life.'

/** The home page's description. */
export const SITE_DESCRIPTION =
  'Bringing you news, entertainment, and stories that matter every day, from Rabino Broadcasting and Advertising Corporation.'

export function absoluteUrl(path: string): string {
  return path.startsWith('http') ? path : `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`
}
