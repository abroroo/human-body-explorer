// Screenshots of the design specimen (docs/design-specimen.html) at a phone viewport, EN and RU.
// Run the dev server first (npm run dev), then:
//   node docs/design-specimen.shoot.mjs [outDir]       (default docs/screens/f-feel)
// URL=http://localhost:5173 by default; W, H, DPR as in tools/shoot.mjs.
import { createRequire } from 'node:module'
import fs from 'node:fs'

const { chromium } = createRequire(import.meta.url)('playwright')
const outDir = process.argv[2] ?? 'docs/screens/f-feel'
const base = (process.env.URL ?? 'http://localhost:5173').replace(/\/$/, '')
const W = Number(process.env.W ?? 390)
const H = Number(process.env.H ?? 844)
const DPR = Number(process.env.DPR ?? 2)
fs.mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch()
const logs = []

async function open(lang, reducedMotion = 'no-preference') {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, reducedMotion, hasTouch: true, isMobile: true })
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && logs.push(`[${lang}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[${lang}] pageerror ${e.message}`))
  await page.goto(`${base}/docs/design-specimen.html?lang=${lang}`, { waitUntil: 'load' })
  await page.waitForSelector('.feel-showcase')
  // the cue measurements render offline; wait until all ten are in
  await page.waitForFunction(() => document.querySelectorAll('.feel-cue-head .feel-mono').length >= 10, null, { timeout: 30000 }).catch(() => logs.push(`[${lang}] cue measurements did not finish`))
  return page
}

/** Scrolls the showcase so `selector` sits at the top, then shoots the phone screen. */
async function shootAt(page, selector, name, above = 8) {
  await page.evaluate(([sel, gap]) => {
    const root = document.querySelector('.feel-showcase')
    const el = sel ? document.querySelector(sel) : null
    root.scrollTop = el ? el.offsetTop - gap : 0
  }, [selector, above])
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${outDir}/${name}.png` })
  console.log('saved', name)
}

/** Every phone screen from top to bottom, with a little overlap. */
async function shootPages(page, prefix) {
  const total = await page.evaluate(() => document.querySelector('.feel-showcase').scrollHeight)
  const step = H - 96
  let i = 0
  for (let y = 0; y < total - 96; y += step) {
    await page.evaluate((top) => (document.querySelector('.feel-showcase').scrollTop = top), y)
    await page.waitForTimeout(250)
    await page.screenshot({ path: `${outDir}/${prefix}-${String(++i).padStart(2, '0')}.png` })
  }
  console.log(`saved ${prefix}-01..${String(i).padStart(2, '0')}`)
}

for (const lang of ['en', 'ru']) {
  const page = await open(lang)
  // play the curves once so the runners rest at the end of their travel
  await page.evaluate(() => document.querySelector('#feel-motion .feel-button')?.click())
  await page.waitForTimeout(1600)
  await shootPages(page, lang)
  await page.close()
}

// the low-quality path: no panel blur, a more opaque panel over the brightest scene
const low = await open('en')
await low.evaluate(() => document.querySelector('.feel-link')?.click())
await shootAt(low, '#feel-type .feel-backdrop', 'en-low-quality', 320)
await low.close()

// reduced motion: the motion section says so and the runners do not travel
const reduced = await open('en', 'reduce')
await reduced.evaluate(() => document.querySelector('#feel-motion .feel-button')?.click())
await reduced.waitForTimeout(800)
await shootAt(reduced, '#feel-motion', 'en-reduced-motion')
await reduced.close()

if (logs.length) console.log(logs.join('\n'))
await browser.close()
