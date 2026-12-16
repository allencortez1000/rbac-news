import type { CSSProperties, ReactNode } from 'react'

/**
 * The plain "We lost the signal" screen, for when the site's own frame (header, footer, fonts) could
 * not be made: global-error.tsx, and the static 500 page served when a cached page fails its first
 * render (src/pages/500.tsx). It carries its own styles, as the site's stylesheet may be what failed.
 */
export const lostSignalBody: CSSProperties = {
  margin: 0,
  minHeight: '100vh',
  display: 'grid',
  placeItems: 'center',
  background: '#212123',
  color: '#fff',
  fontFamily: 'Helvetica Neue, Arial, sans-serif',
}

export const lostSignalButton: CSSProperties = {
  height: 44,
  padding: '0 20px',
  display: 'inline-flex',
  alignItems: 'center',
  border: 0,
  borderRadius: 2,
  background: '#d22630',
  color: '#fff',
  fontSize: 15,
  textDecoration: 'none',
  cursor: 'pointer',
}

export function LostSignal({ tryAgain, digest }: { tryAgain: ReactNode; digest?: string }) {
  return (
    <main style={{ maxWidth: 560, padding: 24 }}>
      <p style={{ color: '#d22630', letterSpacing: '0.15em', textTransform: 'uppercase', fontSize: 13, margin: 0 }}>RBAC News</p>
      <h1 style={{ fontSize: 44, lineHeight: 1, margin: '12px 0 0' }}>We lost the signal</h1>
      <p style={{ fontSize: 17, lineHeight: 1.45, color: 'rgba(255,255,255,0.75)', margin: '16px 0 0' }}>
        The site could not load just now. It is usually back in a moment.
      </p>
      <div style={{ display: 'flex', gap: 12, marginTop: 28, flexWrap: 'wrap' }}>
        {tryAgain}
        {/* A full reload, as the app itself is what failed. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" style={{ height: 44, padding: '0 20px', display: 'inline-flex', alignItems: 'center', border: '1px solid rgba(255,255,255,0.4)', borderRadius: 2, color: '#fff', textDecoration: 'none', fontSize: 15 }}>
          Front page
        </a>
      </div>
      {digest && <p style={{ marginTop: 32, fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>Code {digest}</p>}
    </main>
  )
}
