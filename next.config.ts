import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  // cacheComponents: true,
  // partialPrefetching: true,
  output: process.env.DOCKER_BUILD === '1' ? 'standalone' : undefined,
  poweredByHeader: false,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  serverExternalPackages: ['playwright-core', '@sparticuz/chromium'],
  // Files that are read at run time, which Next.js cannot detect from imports.
  outputFileTracingIncludes: {
    '/api/reports/**': [
      './node_modules/@sparticuz/chromium/bin/**',
      './node_modules/@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-*-normal.woff2',
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
