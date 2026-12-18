// Usage: npm run build && npx vite preview --port 5192, then node docs/screens/a-shell/perf-orbit.mjs <label>
// Frame times in the production build with the real GPU (headed Chromium), desktop 1440 x 900 at DPR 2:
// at rest, and while dragging the body with the mouse, at the body home and the pregnancy home.
// Also the camera's lag: how long after the pointer stops the view takes to settle.
import { createRequire } from 'node:module'
const require = createRequire(process.cwd() + '/package.json')
const { chromium } = require('playwright')
const label = process.argv[2] ?? 'run'
const browser = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization'] })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })
const page = await ctx.newPage()
await page.goto('http://localhost:5192/')
await page.waitForFunction(() => window.__app?.getState().ready, null, { timeout: 120000 })
console.log('gpu', await page.evaluate(() => { const gl = document.querySelector('canvas').getContext('webgl2'); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a' }), 'dpr', await page.evaluate(() => window.__three?.gl?.getPixelRatio?.() ?? devicePixelRatio))
await page.waitForTimeout(4000)
const frames = (ms) => page.evaluate((ms) => new Promise((res) => { const d = []; let last = performance.now(); const end = last + ms; const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else res(d) }; requestAnimationFrame(f) }), ms)
const stats = (d) => { d = d.slice(2).sort((a, b) => a - b); const avg = d.reduce((a, b) => a + b, 0) / d.length; return `avg ${avg.toFixed(1)} ms (${(1000 / avg).toFixed(0)} fps), p95 ${d[Math.floor(d.length * 0.95)].toFixed(1)} ms, max ${d[d.length - 1].toFixed(1)} ms, n ${d.length}` }
const measure = async (where) => {
  const rest = await frames(2500)
  // drag for 3 s: the mouse sweeps left and right across the body
  const cx = 720, cy = 450
  await page.mouse.move(cx, cy); await page.mouse.down()
  const p = frames(3000)
  const t0 = Date.now()
  while (Date.now() - t0 < 2900) { const k = (Date.now() - t0) / 2900; await page.mouse.move(cx + Math.sin(k * Math.PI * 4) * 300, cy + Math.sin(k * Math.PI * 2) * 60); await page.waitForTimeout(8) }
  const drag = await p
  await page.mouse.up()
  // lag: a quick 200 px move, then how long until the azimuth stops changing (within 0.002 rad)
  await page.waitForTimeout(1500)
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 200, cy, { steps: 4 })
  const settle = await page.evaluate(() => new Promise((res) => { const c = window.__cam.controls; const t0 = performance.now(); let a = c.azimuthAngle, still = 0; const f = () => { const b = c.azimuthAngle; still = Math.abs(b - a) < 0.002 ? still + 1 : 0; a = b; if (still >= 3 || performance.now() - t0 > 3000) res(performance.now() - t0); else requestAnimationFrame(f) }; requestAnimationFrame(f) }))
  await page.mouse.up()
  console.log(`${label} ${where} rest: ${stats(rest)}`)
  console.log(`${label} ${where} drag: ${stats(drag)}`)
  console.log(`${label} ${where} catch-up after the pointer stops (button held): ${settle.toFixed(0)} ms`)
}
await measure('body-home')
await page.evaluate(async () => { const s = window.__profile.getState(); const d = new Date(); d.setDate(d.getDate() + 7 * 16); s.setDueDate(d.toISOString().slice(0, 10), 'typed'); s.completeOnboarding(); window.__app.getState().setFlow({ kind: 'home', card: { kind: 'none' } }) })
await page.waitForTimeout(5000)
await measure('pregnancy-home')
await browser.close()
