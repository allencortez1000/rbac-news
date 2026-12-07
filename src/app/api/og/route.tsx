import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ImageResponse } from 'next/og'
import type { NextRequest } from 'next/server'

// Read per request: the title and kicker come from the query string.
export const dynamic = 'force-dynamic'

const asset = (...parts: string[]) => readFile(path.join(process.cwd(), ...parts))

let assets: Promise<{ logo: string; regular: Buffer; medium: Buffer }> | undefined
function loadAssets() {
  assets ??= Promise.all([
    asset('public', 'brand', 'logo-white.svg'),
    asset('src', 'app', 'api', 'og', 'fonts', 'InterTight-Regular.ttf'),
    asset('src', 'app', 'api', 'og', 'fonts', 'InterTight-Medium.ttf'),
  ]).then(([logo, regular, medium]) => ({ logo: `data:image/svg+xml;base64,${logo.toString('base64')}`, regular, medium }))
  return assets
}

/**
 * The share image: GET /api/og?title=…&kicker=…  (1200 × 630 PNG)
 *
 * Browsers may keep it for a day, but shared caches must not: on the original site the CDN
 * stored one response for every title, and every page was shared with the same picture.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const title = (params.get('title') || 'RBAC News').slice(0, 160)
  const kicker = params.get('kicker')?.slice(0, 60)
  const { logo, regular, medium } = await loadAssets()
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#212123',
          borderLeft: '18px solid #d22630',
          padding: '60px 72px',
          fontFamily: 'Inter Tight',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', background: '#d22630', padding: '16px 22px' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} width={300} height={56} alt="" />
          </div>
          {kicker ? (
            <div style={{ display: 'flex', alignItems: 'center', fontSize: 22, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#ffffff' }}>
              <div style={{ width: 12, height: 12, background: '#d22630', marginRight: 14 }} />
              {kicker}
            </div>
          ) : null}
        </div>
        <div style={{ display: 'flex', fontSize: 72, fontWeight: 500, lineHeight: 1.05, letterSpacing: '-0.035em', color: '#ffffff' }}>{title}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 21, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#ababb0' }}>
          <span>rbacnews.com</span>
          <span>Rabino Broadcasting and Advertising Corp.</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: 'Inter Tight', data: regular, weight: 400, style: 'normal' },
        { name: 'Inter Tight', data: medium, weight: 500, style: 'normal' },
      ],
      headers: { 'Cache-Control': 'private, max-age=86400' },
    },
  )
}
