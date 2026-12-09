// Static export keeps Figma Make publishing simple (adapter: static). Output goes to ./out.
const publicUrl = process.env.FIGMA_PUBLIC_URL
const production = process.env.NODE_ENV === 'production'

/** Published sites may live under a path prefix; dev always serves from the root. */
function pathPrefix() {
  if (!production || !publicUrl) return ''
  try {
    const p = new URL(publicUrl).pathname.replace(/\/$/, '')
    return p === '/' ? '' : p
  } catch {
    return publicUrl.startsWith('/') ? publicUrl.replace(/\/$/, '') : ''
  }
}
const basePath = pathPrefix()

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
  // Let the Figma preview origin load dev resources.
  allowedDevOrigins: publicUrl ? [(() => { try { return new URL(publicUrl).hostname } catch { return publicUrl } })()] : [],
}

export default nextConfig
