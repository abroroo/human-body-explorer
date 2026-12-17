import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { COLOR } from './src/design/tokens'

const NAME = 'Inside Nine'
const DESCRIPTION = 'Follow a meal to the baby, week by week. A calm guide to what happens inside, private on your phone.'

/** index.html takes its colours from the design tokens, so the first paint matches the app. */
const tokenHtml = (): Plugin => ({
  name: 'inside-nine-token-html',
  transformIndexHtml: (html) => html.replaceAll('%COLOR_BG%', COLOR.bg).replaceAll('%COLOR_BABY%', COLOR.baby).replaceAll('%APP_DESCRIPTION%', DESCRIPTION),
})

export default defineConfig({
  // relative paths: the app runs from any folder (and as a hosted artifact)
  base: './',
  plugins: [
    react(),
    tokenHtml(),
    VitePWA({
      // a new version waits for the user's "Update": never a reload in the middle of a journey
      registerType: 'prompt',
      injectRegister: false,
      // the glob below already lists the icons once
      includeManifestIcons: false,
      manifest: {
        name: NAME,
        short_name: NAME,
        description: DESCRIPTION,
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: COLOR.bg,
        theme_color: COLOR.bg,
        categories: ['health', 'education'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        // the app shell, the code and the 1.6 MB anatomy model: everything works offline after the
        // first visit. The limit sits well above the model and the bundle (about 1.6 MB each now).
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,json}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // only the app's own files: no runtime caching of anything else, and nothing third-party
        runtimeCaching: [],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: { host: true },
})
