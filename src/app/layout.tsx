import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import type { ReactNode } from 'react'
import { PRELOADER_SCRIPT } from '@/components/site/preloader-script'
import { THEME_SCRIPT } from '@/components/site/theme-script'
import { SITE_DEFAULT_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from '@/lib/site'
import './globals.css'

const interTight = localFont({
  src: './fonts/InterTight-Variable.woff2',
  variable: '--font-inter-tight',
  weight: '100 900',
  display: 'swap',
  fallback: ['Inter', 'Helvetica Neue', 'Arial', 'sans-serif'],
})

const spaceMono = localFont({
  src: './fonts/SpaceMono-Regular.woff2',
  variable: '--font-space-mono',
  weight: '400',
  display: 'swap',
  fallback: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s · ${SITE_NAME}` },
  description: SITE_DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  manifest: '/manifest.webmanifest',
  alternates: { types: { 'application/rss+xml': '/feed.xml' } },
  openGraph: {
    siteName: SITE_NAME,
    locale: 'en_PH',
    type: 'website',
    images: [{ url: '/brand/og-default.png', width: 1200, height: 630, alt: SITE_NAME }],
  },
  twitter: { card: 'summary_large_image' },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/brand/icon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/brand/logo-mark.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/brand/icon-180.png', sizes: '180x180' }],
  },
}

export const viewport: Viewport = {
  themeColor: '#212123',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-PH" className={`${interTight.variable} ${spaceMono.variable}`} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://images.unsplash.com" />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: PRELOADER_SCRIPT }} />
      </head>
      <body>
        {children}
        {process.env.NEXT_PUBLIC_ANALYTICS === 'vercel' && <Analytics />}
      </body>
    </html>
  )
}
