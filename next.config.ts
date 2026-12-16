import path from 'node:path'
import type { NextConfig } from 'next'
import legacyRedirects from './src/content/seed/redirects.json'

const nextConfig: NextConfig = {
  // This folder is the project root, even if a parent folder has its own lockfile.
  outputFileTracingRoot: path.join(__dirname),
  // The share-image route reads these from disk at run time.
  outputFileTracingIncludes: {
    '/api/og': ['./src/app/api/og/fonts/*.ttf', './public/brand/logo-white.svg'],
  },
  devIndicators: false,
  // On Netlify, pictures uploaded in the admin are resized by its image CDN (src/lib/image-loader.ts).
  env: { NEXT_PUBLIC_IMAGE_CDN: process.env.NETLIFY === 'true' ? '1' : '' },
  // The admin's story form sends its picture with it (up to 4 MB, src/app/admin/actions.ts).
  experimental: { serverActions: { bodySizeLimit: '5mb' } },
  images: {
    // Story pictures are pre-sized files; Unsplash and the Sanity CDN resize on request.
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
    deviceSizes: [390, 640, 768, 1024, 1280, 1536, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    qualities: [62, 72],
  },
  // Addresses of the posts on the official site (rbacnews.com), so its links and search results
  // keep working when the domain points here.
  async redirects() {
    return [
      // The newsroom's admin is /admin. Sanity Studio (/studio) opens only once the site has a Sanity project.
      ...(process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ? [] : [{ source: '/studio/:path*', destination: '/admin', permanent: false }]),
      ...legacyRedirects.map(({ source, destination }) => ({ source, destination, permanent: true })),
    ]
  },
}

export default nextConfig
