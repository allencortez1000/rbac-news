/** Public address of the site, without a trailing slash. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://rbac-news.netlify.app').replace(/\/$/, '')

export const SITE_NAME = 'RBAC News'
export const SITE_TITLE = 'RBAC News: news, entertainment and sports from Zambales and Bataan'
/** Default description for pages that do not set their own. */
export const SITE_DEFAULT_DESCRIPTION =
  'News, entertainment and sports from Zambales, Bataan and the Philippines, plus live online radio from Rabino Broadcasting and Advertising Corporation.'

/** The home page's description. */
export const SITE_DESCRIPTION =
  'The latest stories, live stream and radio programs from Rabino Broadcasting and Advertising Corporation. Bringing you news, entertainment, and stories that matter every day.'

export function absoluteUrl(path: string): string {
  return path.startsWith('http') ? path : `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`
}
