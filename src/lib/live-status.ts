/**
 * How long Netlify's CDN keeps /api/live-status's answer, and so how often the home page's live band
 * asks for it: asking more often would only be answered from the CDN again, and every request
 * costs Netlify credits all the same. The corner player asks again 5 seconds past this after an
 * editor's change (LiveDock.tsx).
 */
export const LIVE_STATUS_SECONDS = 30
