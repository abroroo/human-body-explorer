// Frame-time check for the craft bar: 60 fps on a phone viewport with the CPU slowed down 4x.
//
//   npm run dev            (or: npm run build && npm run preview)
//   node tools/perf.mjs "week=32@3000" "tour=portal&step=1@3000"
//
// Each argument is a query string, optionally followed by @<ms to settle before sampling>.
// Env: URL (default http://localhost:5173/), RATE (CPU slowdown, default 4), SECONDS (sample
// length, default 6), W, H, DPR (default 390 x 844 x 3), HEADED=1 (real GPU: needed for a
// meaningful number, since headless Chromium renders WebGL in software), PRE (JS to run before
// sampling, e.g. "import('/src/journeys/index.ts').then(m => m.startMealJourney('yogurt', 24))"),
// WARN_ONLY=1 (report without failing).
//
// Pass: p95 frame time <= 18 ms (60 fps with one frame of jitter) and no frame over 50 ms.
import { chromium } from 'playwright'

const queries = process.argv.slice(2)
if (!queries.length) {
  console.error('usage: node tools/perf.mjs "<query>[@settleMs]" ...')
  process.exit(2)
}
const base = process.env.URL ?? 'http://localhost:5173/'
const rate = Number(process.env.RATE ?? 4)
const seconds = Number(process.env.SECONDS ?? 6)
const P95_MS = 18
const MAX_MS = 50

const browser = await chromium.launch({
  headless: !process.env.HEADED,
  args: process.env.HEADED ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({
  viewport: { width: Number(process.env.W ?? 390), height: Number(process.env.H ?? 844) },
  deviceScaleFactor: Number(process.env.DPR ?? 3),
  isMobile: true,
  hasTouch: true,
})
const cdp = await page.context().newCDPSession(page)
let failed = false

for (const item of queries) {
  const [q, settle] = item.split('@')
  await page.goto(`${base}?${q}`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__app?.getState().ready, null, { timeout: 120000 })
  if (process.env.PRE) await page.evaluate(process.env.PRE)
  await page.waitForTimeout(Number(settle ?? 3000))
  const renderer = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unknown'
  })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
  const frames = await page.evaluate(
    (ms) =>
      new Promise((resolve) => {
        const out = []
        let last = performance.now()
        const end = last + ms
        const tick = (now) => {
          out.push(now - last)
          last = now
          if (now < end) requestAnimationFrame(tick)
          else resolve(out)
        }
        requestAnimationFrame(tick)
      }),
    seconds * 1000,
  )
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  const sorted = frames.slice(1).sort((a, b) => a - b)
  const pick = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]
  const p50 = pick(0.5), p95 = pick(0.95), max = sorted[sorted.length - 1]
  const ok = p95 <= P95_MS && max <= MAX_MS
  if (!ok) failed = true
  console.log(
    `${ok ? 'PASS' : 'FAIL'} ${q}  cpu ${rate}x  frames ${sorted.length}  p50 ${p50.toFixed(1)} ms  p95 ${p95.toFixed(1)} ms  max ${max.toFixed(1)} ms  (${renderer})`,
  )
  if (/swiftshader|software/i.test(renderer)) console.log('  note: software WebGL; run with HEADED=1 on a machine with a GPU for a real number')
}

await browser.close()
process.exit(failed && !process.env.WARN_ONLY ? 1 : 0)
