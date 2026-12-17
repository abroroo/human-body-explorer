import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { silhouetteSvg } from './src/app/ui/silhouette'
import { COLOR, DURATION } from './src/design/tokens'

const NAME = 'Inside Nine'
const DESCRIPTION = 'Follow a meal to the baby, week by week. A calm guide to what happens inside, private on your phone.'

/**
 * index.html takes its colours from the design tokens, and its first paint is the shell's loading
 * state (the softly lit silhouette and a quiet progress line), drawn before any script runs; React
 * replaces it with the same picture.
 */
const firstPaint = () =>
  `<div class="app-first-static"><div class="app-first-body">${silhouetteSvg({ key: COLOR.keyLight, rim: COLOR.rimLight, bg: COLOR.bg })}</div><div class="app-first-line"><span></span></div></div>`
const firstPaintCss = () =>
  [
    `#root>.app-first-static{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 7vh);height:46vh;aspect-ratio:2/3;transform:translateX(-50%)}`,
    `#root>.app-first-static .app-first-body,#root>.app-first-static svg{display:block;width:100%;height:100%}`,
    `#root>.app-first-static .app-first-line{position:absolute;left:50%;bottom:-2px;width:96px;height:2px;margin-left:-48px;overflow:hidden;border-radius:999px;background:${COLOR.line}}`,
    `#root>.app-first-static .app-first-line span{position:absolute;top:0;bottom:0;width:30%;background:${COLOR.accent};opacity:.75;animation:fp-drift ${DURATION.scene * 1.5}s linear infinite}`,
    `@keyframes fp-drift{from{left:-30%}to{left:100%}}`,
    `@media (prefers-reduced-motion:reduce){#root>.app-first-static .app-first-line span{animation:none;left:35%}}`,
  ].join('')
const tokenHtml = (): Plugin => ({
  name: 'inside-nine-token-html',
  // before Vite's own processing, which drops the CSS comment the first-paint rules replace
  transformIndexHtml: {
    order: 'pre',
    handler: (html: string) =>
      html
        .replaceAll('%COLOR_BG%', COLOR.bg)
        .replaceAll('%COLOR_BABY%', COLOR.baby)
        .replaceAll('%APP_DESCRIPTION%', DESCRIPTION)
        .replace('/* %FIRST_PAINT_CSS% */', firstPaintCss())
        .replace('<div id="root"></div>', `<div id="root">${firstPaint()}</div>`),
  },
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
