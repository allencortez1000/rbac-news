import path from 'node:path'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // This folder is the project root, even if a parent folder has its own lockfile.
  outputFileTracingRoot: path.join(__dirname),
  // The share-image route reads these from disk at run time.
  outputFileTracingIncludes: {
    '/api/og': ['./src/app/api/og/fonts/*.ttf', './public/brand/logo-white.svg'],
  },
  // No floating dev badge: it would show up in the visual comparisons.
  devIndicators: false,
  images: {
    // Images are served straight from Unsplash or the Sanity CDN, which resize on request.
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
    deviceSizes: [390, 640, 768, 1024, 1280, 1536, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    // Hero images use 62, everything else the default 72.
    qualities: [62, 72],
  },
}

export default nextConfig
