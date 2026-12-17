// Phone screenshots of every step of generated journeys (workstream C's visual check).
// Run `npm run dev`, then from the repository root:
//
//   node src/journeys/shoot-journeys.mjs <outdir> <kind:id:week> ...
//   node src/journeys/shoot-journeys.mjs shots meal:salmon:40 question:kicks:36
//
// kind is `meal` or `question`. Environment: URL (default http://localhost:5173/), W, H, DPR
// (default 390 x 844 at 2x), STEPS (e.g. "6,7,8": only those steps), RU=1 (Russian),
// LOW=1 (quality 'low'), REDUCED=1 (prefers-reduced-motion), AT (where in each step, 0 to 1,
// default 0.6), SETTLE (ms to wait for the camera, default 2600), QUALITY (JPEG, default 70),
// SUFFIX (added to file names). Each step is paused at AT so particles and camera are still.
// Output is JPEG; keep it out of the repository unless a reviewer asked for that image.
import { createRequire } from 'node:module'
import fs from 'node:fs'

const require = createRequire(`${process.cwd()}/package.json`)
const { chromium } = require('playwright')

const [outDir, ...items] = process.argv.slice(2)
if (!outDir || !items.length) {
  console.log('usage: node src/journeys/shoot-journeys.mjs <outdir> <meal|question>:<id>:<week> ...')
  process.exit(1)
}
const env = process.env
const base = env.URL ?? 'http://localhost:5173/'
const settle = Number(env.SETTLE ?? 2600)
const at = Number(env.AT ?? 0.6)
const only = env.STEPS ? env.STEPS.split(',').map(Number) : null
fs.mkdirSync(outDir, { recursive: true })

// software WebGL in headless Chromium: fine for pictures, meaningless for frame rates
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({
  viewport: { width: Number(env.W ?? 390), height: Number(env.H ?? 844) },
  deviceScaleFactor: Number(env.DPR ?? 2),
  reducedMotion: env.REDUCED ? 'reduce' : 'no-preference',
})
const problems = []
page.on('console', (m) => {
  if (m.type() === 'error') problems.push(`[console] ${m.text()}`)
})
page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`))

for (const item of items) {
  const [kind, id, week] = item.split(':')
  await page.goto(`${base}?week=${week}${env.RU ? '&lang=ru' : ''}`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__app?.getState().ready, null, { timeout: 180000 })
  // the legacy explorer's side panels are not part of a journey
  await page.addStyleTag({ content: '.sidebar,.info-panel,.hint{display:none!important}' })
  await page.waitForTimeout(1500)
  const info = await page.evaluate(
    async ([kind, id, week, low]) => {
      const journeys = await import('/src/journeys/index.ts')
      const tourId = kind === 'meal' ? journeys.startMealJourney(id, Number(week)) : journeys.startBodyQuestion(id, Number(week))
      // null while week content is paused: nothing plays
      if (!tourId) return { steps: [], stops: [] }
      if (low) window.__app.getState().setQuality('low')
      const journey = journeys.journeyFromId(tourId)
      return { steps: journey.steps.map((s) => s.role ?? 'step'), stops: journey.stops }
    },
    [kind, id, week, !!env.LOW],
  )
  for (let i = 0; i < info.steps.length; i++) {
    if (only && !only.includes(i)) continue
    // play the step very slowly while the camera and the scene's fades settle (fades that follow
    // the tour clock would freeze half-way if paused at once), then pause at AT of the step
    await page.evaluate((i) => {
      const s = window.__app.getState()
      s.setSpeed(0.02)
      s.setStep(i)
      s.setPlaying(true)
    }, i)
    await page.waitForTimeout(settle)
    await page.evaluate((at) => {
      const s = window.__app.getState()
      s.setPlaying(false)
      window.__fx.clock.t = window.__fx.clock.duration * at
    }, at)
    await page.waitForTimeout(400)
    // a meal step is named by its stop, a question step by its role (beat, whenToCall)
    const stop = info.stops.filter((s) => s.step <= i).pop()?.id ?? info.steps[i]
    const name = `${kind}-${id}-w${week}-${String(i).padStart(2, '0')}-${stop}${env.SUFFIX ?? ''}.jpg`
    await page.screenshot({ path: `${outDir}/${name}`, type: 'jpeg', quality: Number(env.QUALITY ?? 70) })
    console.log('saved', name)
  }
}
if (problems.length) console.log([...new Set(problems)].slice(0, 20).join('\n'))
await browser.close()
