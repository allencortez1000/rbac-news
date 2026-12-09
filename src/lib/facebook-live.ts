/**
 * RBAC News live on Facebook. Facebook comes first: while the Page is live on Facebook, the Live
 * page, the home banner and the mini player show that broadcast, even if YouTube is live too.
 *
 * The site learns of a broadcast in one of three ways, the first that gives one winning:
 * 1. RBAC_FACEBOOK_LIVE_URL, a setting of the site (a test, or a stand-in in an emergency);
 * 2. the "Facebook live address" an editor pastes in the admin (/admin/live), or in the Studio's
 *    Live status when the site uses Sanity ("studio" below means either);
 * 3. by itself, with the RBAC News Page's access token (RBAC_FACEBOOK_PAGE_TOKEN): the server asks
 *    Facebook's Graph API for the Page's live videos and takes the one whose status is LIVE.
 * Facebook and Sanity's Studio are asked at most every 30 seconds, whoever is visiting; the
 * admin's own file is read every time, so a live saved there shows at once.
 *
 * Facebook's player needs the broadcast's own address: unlike YouTube, Facebook has no address
 * that shows "this Page's live stream, if any".
 */
export interface FacebookLive {
  /** The broadcast's address on facebook.com. */
  href: string
  title: string
}

/** What the site reports, with why when nothing is live (for the newsroom, never a secret). */
export interface FacebookLiveAnswer {
  live: FacebookLive | null
  /** How the site knows: the Page token, the site setting, the Studio, or none of them. */
  via: 'page' | 'setting' | 'studio' | 'none'
  /**
   * Set when Facebook could not be asked: "token" (refused, expired, missing permission), "refused"
   * or "unreachable"; or when the address set by hand cannot be shown: "share-link" or "not-facebook".
   */
  problem?: string
}

const DEFAULT_TITLE = 'RBAC News Live'
const GRAPH = 'https://graph.facebook.com/v27.0'
/** How long one answer from Facebook is reused. */
const REUSE_MS = 30_000

/**
 * Facebook's share addresses (facebook.com/share/…, fb.watch/…) open in a browser but not in its
 * embedded player, which says "Video Unavailable" (seen with a real RBAC broadcast, December 2026).
 */
export function isFacebookShareLink(value: string): boolean {
  try {
    const url = new URL(value)
    return url.hostname === 'fb.watch' || url.pathname.startsWith('/share/')
  } catch {
    return false
  }
}

/** A video's own https address on facebook.com (e.g. …/videos/123…/): the kind Facebook's player shows. */
export function isFacebookVideoUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && /(^|\.)facebook\.com$/.test(url.hostname) && !isFacebookShareLink(value)
  } catch {
    return false
  }
}

/** The address of Facebook's embedded player, sized to the box it fills. */
export function facebookPlayerSrc(href: string, width: number, height: number): string {
  const params = new URLSearchParams({
    href,
    show_text: 'false',
    width: String(Math.round(width)),
    height: String(Math.round(height)),
    autoplay: 'true',
    mute: 'true',
  })
  return `https://www.facebook.com/plugins/video.php?${params}`
}

interface GraphLiveVideo {
  id?: string
  status?: string
  title?: string
  permalink_url?: string
  video?: { id?: string }
}
interface GraphReply {
  data?: GraphLiveVideo[]
  error?: { code?: number; type?: string; message?: string }
}

/** Facebook errors that mean the token is wrong, expired or lacks a permission. */
const TOKEN_ERRORS = new Set([10, 102, 190, 200])

/**
 * Asks Facebook whether the Page is live now. `page` is the Page's id, or "me" (with a Page
 * token, "me" is the Page itself). Throws a short reason when Facebook cannot be asked.
 */
export async function askFacebookPage(token: string, page = 'me', graph = GRAPH): Promise<FacebookLive | null> {
  // Ask for the fields that make an embeddable address. If Facebook does not know one of them,
  // ask again with fewer: which fields each version of the API offers is not fully documented.
  const fieldSets = ['id,status,title,permalink_url,video{id}', 'id,status,title,video', 'id,status,title']
  let reply: GraphReply = {}
  for (const fields of fieldSets) {
    const url = `${graph}/${encodeURIComponent(page)}/live_videos?${new URLSearchParams({ fields, limit: '10', access_token: token })}`
    let response: Response
    try {
      response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) })
    } catch {
      throw new Error('unreachable')
    }
    reply = (await response.json().catch(() => ({}))) as GraphReply
    // 100 about a field: one this version does not have.
    if (reply.error?.code === 100 && /field/i.test(reply.error.message ?? '')) continue
    break
  }
  if (reply.error) throw new Error(TOKEN_ERRORS.has(reply.error.code ?? 0) || reply.error.type === 'OAuthException' ? 'token' : 'refused')

  const now = (reply.data ?? []).find((video) => video.status === 'LIVE')
  if (!now) return null
  const href = now.permalink_url
    ? new URL(now.permalink_url, 'https://www.facebook.com').href
    : `https://www.facebook.com/watch/?v=${encodeURIComponent(now.video?.id ?? now.id ?? '')}`
  return { href, title: now.title?.trim() || DEFAULT_TITLE }
}

/** Reads the address an editor set in the Studio: null when there is none. */
export type StudioReader = () => Promise<{ url: string; title: string | null } | null>

let reused: { at: number; answer: FacebookLiveAnswer } | null = null
const reusedStudio = new WeakMap<StudioReader, { at: number; value: Awaited<ReturnType<StudioReader>> }>()

async function askStudio(read: StudioReader, reuseMs: number): Promise<Awaited<ReturnType<StudioReader>>> {
  const last = reusedStudio.get(read)
  if (last && Date.now() - last.at < reuseMs) return last.value
  let value: Awaited<ReturnType<StudioReader>> = null
  try {
    value = await read()
  } catch (error) {
    // The Studio out of reach: carry on without it.
    console.error(`Reading the Facebook live address from the Studio failed: ${error instanceof Error ? error.message : error}`)
  }
  reusedStudio.set(read, { at: Date.now(), value })
  return value
}

/** Why an address set by hand cannot be shown, or null when it can. */
function handSetProblem(url: string, where: string): string | null {
  if (isFacebookVideoUrl(url)) return null
  const problem = isFacebookShareLink(url) ? 'share-link' : 'not-facebook'
  console.error(
    problem === 'share-link'
      ? `${where} is a Facebook share link, which its player cannot show: use the address in the browser bar while the video is open (…/videos/…).`
      : `${where} is not the address of a video on facebook.com.`,
  )
  return problem
}

/**
 * Whether RBAC News is live on Facebook now. Read on the server. `readStudio` reads the address an
 * editor set (in Sanity's Studio, or in the admin); its answer is reused for `studioReuseMs`.
 */
export async function getFacebookLive(readStudio?: StudioReader, studioReuseMs = REUSE_MS): Promise<FacebookLiveAnswer> {
  let handProblem: { via: 'setting' | 'studio'; problem: string } | undefined

  const setting = process.env.RBAC_FACEBOOK_LIVE_URL?.trim()
  if (setting) {
    const problem = handSetProblem(setting, 'RBAC_FACEBOOK_LIVE_URL')
    if (!problem) return { live: { href: setting, title: process.env.RBAC_FACEBOOK_LIVE_TITLE?.trim() || DEFAULT_TITLE }, via: 'setting' }
    handProblem = { via: 'setting', problem }
  }

  const studio = readStudio ? await askStudio(readStudio, studioReuseMs) : null
  if (studio) {
    const problem = handSetProblem(studio.url, 'The Facebook live address in the Studio')
    if (!problem) return { live: { href: studio.url, title: studio.title || DEFAULT_TITLE }, via: 'studio' }
    handProblem ??= { via: 'studio', problem }
  }

  const token = process.env.RBAC_FACEBOOK_PAGE_TOKEN?.trim()
  if (!token) return handProblem ? { live: null, ...handProblem } : { live: null, via: 'none' }

  if (reused && Date.now() - reused.at < REUSE_MS) return reused.answer
  let answer: FacebookLiveAnswer
  try {
    const page = process.env.RBAC_FACEBOOK_PAGE_ID?.trim() || 'me'
    answer = { live: await askFacebookPage(token, page, process.env.RBAC_FACEBOOK_GRAPH_URL?.trim() || GRAPH), via: 'page' }
  } catch (error) {
    const problem = error instanceof Error ? error.message : 'refused'
    console.error(`Facebook live check failed: ${problem}`)
    answer = { live: null, via: 'page', problem }
  }
  reused = { at: Date.now(), answer }
  return answer
}
