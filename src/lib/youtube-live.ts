/**
 * A YouTube live set by hand in the admin. The site finds a public live on the RBAC News channel
 * by itself (src/components/live/LiveStage.tsx); an address set by hand is for the other cases
 * (an unlisted stream, another channel, or to show it at once), and wins over that check.
 * Facebook still comes first.
 *
 * Before it is saved, YouTube is asked (its public oEmbed address, no key needed) whether the
 * video exists and may be shown on other sites, so the site never shows "Video unavailable".
 *
 * No import, so the tests can load this file as it is (tests/admin.test.mjs).
 */
export type YouTubeVideoCheck =
  /** YouTube shows it on other sites; its title, when YouTube gave one. */
  | { ok: true; title: string | null }
  /** "not-found": no such video, or removed; "not-embeddable": private, or its owner turned embedding off. */
  | { ok: false; problem: 'not-found' | 'not-embeddable' }
  /** YouTube could not be asked. */
  | { ok: null }

export async function checkYouTubeVideo(videoId: string, base = 'https://www.youtube.com'): Promise<YouTubeVideoCheck> {
  const url = `${base}/oembed?${new URLSearchParams({ format: 'json', url: `https://www.youtube.com/watch?v=${videoId}` })}`
  let response: Response
  try {
    response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(6000) })
  } catch {
    return { ok: null }
  }
  if (response.ok) {
    const body = (await response.json().catch(() => ({}))) as { title?: unknown }
    return { ok: true, title: typeof body.title === 'string' && body.title.trim() ? body.title.trim() : null }
  }
  if (response.status === 401 || response.status === 403) return { ok: false, problem: 'not-embeddable' }
  if (response.status === 400 || response.status === 404) return { ok: false, problem: 'not-found' }
  return { ok: null }
}

/** The address the site keeps for a video. */
export const youtubeWatchUrl = (videoId: string) => `https://www.youtube.com/watch?v=${videoId}`
