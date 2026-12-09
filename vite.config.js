import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import basicSsl from '@vitejs/plugin-basic-ssl'

// `npm run dev:phone` serves over HTTPS on your local network so GPS works on a phone
// (browsers only allow geolocation on https:// or localhost).
// ---------- SEO / Google Search Console ----------
// Set these in Cloudflare (Settings → Build → Variables) or in .env:
//   VITE_SITE_URL=https://your-domain.com             (your live address, no trailing slash)
//   VITE_GOOGLE_SITE_VERIFICATION=xxxxxxxxxxxxxxxx    (the "content" value from Search Console's HTML-tag method)
const PUBLIC_ROUTES = ['/', '/orders', '/tracking', '/directions', '/become-agent']
const PRIVATE_ROUTES = ['/admin', '/agent', '/account', '/chat', '/signin', '/tracking/']

function seo(env) {
  const site = (env.VITE_SITE_URL || process.env.VITE_SITE_URL || '').trim().replace(/\/+$/, '')
  const verification = (env.VITE_GOOGLE_SITE_VERIFICATION || process.env.VITE_GOOGLE_SITE_VERIFICATION || '').trim()
  return {
    name: 'fuelup-seo',
    transformIndexHtml(html) {
      const head = []
      if (site) head.push(`<link rel="canonical" href="${site}/" />`, `<meta property="og:url" content="${site}/" />`)
      if (verification) head.push(`<meta name="google-site-verification" content="${verification}" />`)
      return html.replaceAll('%SITE_URL%', site).replace('<!--seo:head-->', head.join('\n    '))
    },
    generateBundle() {
      const robots = ['User-agent: *', 'Allow: /', ...PRIVATE_ROUTES.map((r) => `Disallow: ${r}`)]
      if (site) robots.push('', `Sitemap: ${site}/sitemap.xml`)
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots.join('\n') + '\n' })
      if (site) {
        const today = new Date().toISOString().slice(0, 10)
        const urls = PUBLIC_ROUTES.map(
          (r) => `  <url><loc>${site}${r}</loc><lastmod>${today}</lastmod><priority>${r === '/' ? '1.0' : '0.8'}</priority></url>`,
        )
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: xml })
      } else {
        this.warn('VITE_SITE_URL is not set: sitemap.xml and canonical links were skipped.')
      }
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    seo(loadEnv(mode, process.cwd(), 'VITE_')),
    mode === 'phone' && basicSsl(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'logo.png', 'images/*.svg'],
      manifest: {
        id: '/',
        name: 'Fuel Up',
        short_name: 'Fuel Up',
        lang: 'en',
        categories: ['travel', 'shopping', 'utilities'],
        description: 'Order fuel delivered to your car, motorcycle or home — and track it live.',
        theme_color: '#ff6a00',
        background_color: '#fff7f0',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        shortcuts: [
          { name: 'Order fuel', short_name: 'Order', url: '/orders', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Track delivery', short_name: 'Track', url: '/tracking', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Chat', short_name: 'Chat', url: '/chat', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
        ],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,ico,woff2}'],
        globIgnores: ['og-image.png'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/robots\.txt$/, /^\/sitemap\.xml$/, /^\/google[\w-]*\.html$/],
        importScripts: ['/sw-notify.js'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/[abc]\.tile\.openstreetmap\.org\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'osm-tiles',
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 14 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ].filter(Boolean),
}))
