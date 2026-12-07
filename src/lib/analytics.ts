/** Record a custom event with whichever analytics script is on the page (Plausible or Vercel). */
export function trackEvent(name: string, props: Record<string, unknown> = {}): void {
  try {
    const w = window as unknown as {
      plausible?: (event: string, options: { props: Record<string, unknown> }) => void
      va?: (kind: string, payload: { name: string; data: Record<string, unknown> }) => void
    }
    if (w.plausible) w.plausible(name, { props })
    else if (w.va) w.va('event', { name, data: props })
  } catch {
    // Analytics must never break the page.
  }
}
