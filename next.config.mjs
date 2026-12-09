const production = process.env.NODE_ENV === 'production'
// Set NEXT_PUBLIC_BASE_PATH when publishing under a path prefix.
const basePath = production ? (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/$/, '') : ''

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  // The dev server gets its own folder so a production build (publish checks) never overwrites it.
  // Production keeps the default distDir, which makes the static export land in ./out.
  ...(production ? {} : { distDir: '.next-dev' }),
  basePath,
  images: { unoptimized: true },
  reactStrictMode: true,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
}

export default nextConfig
