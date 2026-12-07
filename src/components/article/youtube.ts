/** The video id in a YouTube watch, share, embed, live or shorts link, or null. */
export function youtubeId(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    if (parsed.hostname === 'youtu.be') return parsed.pathname.slice(1) || null
    if (!/youtube(-nocookie)?\.com$/.test(parsed.hostname)) return null
    if (parsed.searchParams.get('v')) return parsed.searchParams.get('v')
    const match = parsed.pathname.match(/\/(embed|live|shorts)\/([A-Za-z0-9_-]{6,})/)
    return match ? match[2] : null
  } catch {
    return null
  }
}
