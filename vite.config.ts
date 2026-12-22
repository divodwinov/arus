import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

/**
 * Self-host Tesseract (worker, WASM core, ind+eng language data) under /tesseract/
 * so scanning never calls a CDN and works offline once cached.
 */
function copyTesseract(): Plugin {
  const files: [string, string][] = [
    ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
    ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js', 'core/tesseract-core-lstm.wasm.js'],
    ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'core/tesseract-core-simd-lstm.wasm.js'],
    ['node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'core/tesseract-core-relaxedsimd-lstm.wasm.js'],
    ['node_modules/@tesseract.js-data/ind/4.0.0_best_int/ind.traineddata.gz', 'lang/ind.traineddata.gz'],
    ['node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'lang/eng.traineddata.gz'],
  ]
  return {
    name: 'arus:copy-tesseract',
    buildStart() {
      for (const [from, to] of files) {
        const src = resolve(from)
        const dest = resolve('public/tesseract', to)
        if (existsSync(dest) && statSync(dest).size === statSync(src).size) continue
        mkdirSync(dirname(dest), { recursive: true })
        copyFileSync(src, dest)
      }
    },
  }
}

export default defineConfig({
  plugins: [
    copyTesseract(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      // the app registers the worker itself and shows an "Update available" toast
      injectRegister: false,
      // icons/favicon are already matched by workbox.globPatterns below
      includeManifestIcons: false,
      manifest: {
        id: '/',
        name: 'Arus — Personal Finance',
        short_name: 'Arus',
        description: 'Track spending, income and assets. Scan receipts on-device. Your data never leaves your phone.',
        lang: 'en',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#FFFFFF',
        theme_color: '#FFFFFF',
        categories: ['finance', 'productivity'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // app shell + fonts are precached on install → the app opens offline
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,woff2}'],
        // OCR files are big (~13 MB for all core variants); cache only what a device uses, on first scan
        globIgnores: ['tesseract/**'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: '/index.html',
        // the privacy and support pages are their own pages, not the app
        navigateFallbackDenylist: [/^\/(privacy|support)/],
        cleanupOutdatedCaches: true,
        // push notifications (public/push-sw.js)
        importScripts: ['push-sw.js'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/tesseract/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'arus-ocr',
              expiration: { maxEntries: 10 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    // one ~1.6 MB bundle (charts, motion, React); it's precached by the service worker,
    // so after the first visit it loads from the phone, not the network
    chunkSizeWarningLimit: 1800,
  },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
})
