import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import basicSsl from '@vitejs/plugin-basic-ssl'

import fs from 'node:fs'
import { FAQ, PRIVATE_PREFIXES, PUBLIC_PAGES, SITE_NAME, SITE_URL } from './src/seo-pages.js'

// `npm run dev:phone` serves over HTTPS on your local network so GPS works on a phone
// (browsers only allow geolocation on https:// or localhost).

// ---------- SEO / Google Search Console ----------
// The site address is https://fuelupp.app (src/seo-pages.js). Optional overrides, set in
// Cloudflare (Settings → Build → Variables) or in .env:
//   VITE_SITE_URL=https://fuelupp.app                 (only if the address ever changes)
//   VITE_GOOGLE_SITE_VERIFICATION=xxxxxxxxxxxxxxxx    (only for Search Console's "HTML tag" method)
const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function fillPage(html, site, path) {
  const page = PUBLIC_PAGES[path]
  const url = site + path
  let ld = ''
  if (path !== '/') {
    ld = `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: SITE_NAME, item: `${site}/` },
        { '@type': 'ListItem', position: 2, name: page.name, item: url },
      ],
    })}</script>`
  }
  if (path === '/how-it-works') {
    ld += `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    })}</script>`
  }
  return html
    .replaceAll('%PAGE_TITLE%', esc(page.title))
    .replaceAll('%PAGE_DESC%', esc(page.description))
    .replaceAll('%PAGE_URL%', esc(url))
    .replaceAll('%PAGE_H1%', esc(page.h1))
    .replaceAll('%PAGE_INTRO%', esc(page.intro))
    .replace('<!--seo:page-ld-->', ld)
}

function seo(env) {
  const site = (env.VITE_SITE_URL || process.env.VITE_SITE_URL || SITE_URL).trim().replace(/\/+$/, '')
  const verification = (env.VITE_GOOGLE_SITE_VERIFICATION || process.env.VITE_GOOGLE_SITE_VERIFICATION || '').trim()
  return {
    name: 'fuelup-seo',
    enforce: 'post',
    transformIndexHtml(html, ctx) {
      const head = verification ? `<meta name="google-site-verification" content="${esc(verification)}" />` : ''
      const out = html.replaceAll('%SITE_URL%', site).replace('<!--seo:head-->', head)
      return ctx.server ? fillPage(out, site, '/') : out // dev server: show the home page's text
    },
    generateBundle(_, bundle) {
      // One ready-made HTML file per public page, each with its own title, description, canonical link and text.
      // Cloudflare serves /orders.html at /orders; all other paths still fall back to index.html (the app).
      const template = bundle['index.html']
      if (!template) return
      const html = String(template.source)
      for (const path of Object.keys(PUBLIC_PAGES)) {
        if (path === '/') continue
        this.emitFile({ type: 'asset', fileName: `${path.slice(1)}.html`, source: fillPage(html, site, path) })
      }
      template.source = fillPage(html, site, '/')

      const robots = ['User-agent: *', 'Allow: /', ...PRIVATE_PREFIXES.map((r) => `Disallow: ${r}`), '', `Sitemap: ${site}/sitemap.xml`]
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots.join('\n') + '\n' })

      const today = new Date().toISOString().slice(0, 10)
      const urls = Object.entries(PUBLIC_PAGES).map(([path, page]) =>
        [
          '  <url>',
          `    <loc>${site}${path}</loc>`,
          `    <lastmod>${today}</lastmod>`,
          `    <changefreq>${page.changefreq}</changefreq>`,
          `    <priority>${page.priority}</priority>`,
          path === '/' ? `    <image:image><image:loc>${site}/og-image.png</image:loc></image:image>` : '',
          '  </url>',
        ]
          .filter(Boolean)
          .join('\n'),
      )
      const xml =
        '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
        urls.join('\n') +
        '\n</urlset>\n'
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: xml })

      // Google Play (Trusted Web Activity): proves the Android app and fuelupp.app belong together, so the app
      // opens full-screen without a browser bar. Fill in play-store/android.json (see play-store/README.md).
      const android = JSON.parse(fs.readFileSync('play-store/android.json', 'utf8'))
      if (android.sha256CertFingerprints?.length) {
        const links = [
          {
            relation: ['delegate_permission/common.handle_all_urls'],
            target: { namespace: 'android_app', package_name: android.packageId, sha256_cert_fingerprints: android.sha256CertFingerprints },
          },
        ]
        this.emitFile({ type: 'asset', fileName: '.well-known/assetlinks.json', source: JSON.stringify(links, null, 2) + '\n' })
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
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        display_override: ['standalone', 'minimal-ui'],
        prefer_related_applications: false,
        screenshots: [
          { src: 'screenshots/phone-home.png', sizes: '1080x1920', type: 'image/png', form_factor: 'narrow', label: 'Order fuel and track it live' },
          { src: 'screenshots/phone-directions.png', sizes: '1080x1920', type: 'image/png', form_factor: 'narrow', label: 'Free GPS directions and live location' },
          { src: 'screenshots/desktop-home.png', sizes: '1920x1080', type: 'image/png', form_factor: 'wide', label: 'Fuel Up on desktop' },
        ],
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
        globIgnores: ['og-image.png', 'screenshots/**'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/\.well-known\//, /^\/robots\.txt$/, /^\/sitemap\.xml$/, /^\/google[\w-]*\.html$/],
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
