// Visual QA of the placenta gate on phones: a real touch drag (CDP touch events, so the page gets
// pointer events with pointerType "touch") of every substance onto the villus, with a screenshot
// idle, mid-drag (held over the villus) and crossing.
//
//   npm run dev -- --port 5184
//   URL=http://localhost:5184/ node src/gate/qa/shoot.mjs docs/screens/d-gate
//
// Env: URL, DEVICES ("Pixel 7,iPhone 13", or a size such as "844x390"), SUBSTANCES (comma list),
// WEEK (scene week, default the app's), LANG_QA (en|ru), REDUCED=1
// (prefers-reduced-motion), QUALITY=low, KEYBOARD=1 (Enter on the substance's send button, the
// path keyboard and screen-reader users take, instead of a drag), CROSS_SIM (seconds of the
// crossing, on the scene's clock, before the crossing shot; default 3), DPR (default 2), EXTRA=1
// (also a later shot, 4 s on), SHOTS (states to save, e.g. "crossing"). Headless Chromium renders
// WebGL in software: screenshots are faithful, frame rates are not.
import fs from 'node:fs'
import { chromium, devices } from 'playwright'

const out = process.argv[2] ?? 'docs/screens/d-gate'
const base = process.env.URL ?? 'http://localhost:5173/'
const deviceNames = (process.env.DEVICES ?? 'Pixel 7,iPhone 13').split(',').map((s) => s.trim())
const substances = (process.env.SUBSTANCES ?? 'glucose,aminoAcids,iron,dha,caffeine,alcohol').split(',')
const lang = process.env.LANG_QA ?? 'en'
const week = process.env.WEEK ? Number(process.env.WEEK) : undefined
const keyboard = !!process.env.KEYBOARD
// seconds of the crossing on the scene's own clock before the crossing shot: a software renderer
// runs the scene slower than real time, so waiting on wall time would catch the drop still blooming
const crossSim = Number(process.env.CROSS_SIM ?? 3)
// which states to save (the drag runs either way): idle, drag (or flying), crossing, later
const keep = (process.env.SHOTS ?? 'idle,drag,flying,crossing,later').split(',').map((k) => k.trim())
fs.mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const logs = []

for (const name of deviceNames) {
  const custom = /^(\d+)x(\d+)$/.exec(name)
  const d = custom ? { viewport: { width: +custom[1], height: +custom[2] }, screen: { width: +custom[1], height: +custom[2] }, userAgent: undefined } : devices[name]
  if (!d) throw new Error(`unknown device ${name}`)
  const context = await browser.newContext({
    viewport: d.viewport,
    screen: d.screen,
    userAgent: d.userAgent,
    deviceScaleFactor: Number(process.env.DPR ?? 2),
    isMobile: true,
    hasTouch: true,
    reducedMotion: process.env.REDUCED ? 'reduce' : 'no-preference',
  })
  const page = await context.newPage()
  page.on('console', (m) => { if (m.type() === 'error') logs.push(`[${name}] ${m.text()}`) })
  page.on('pageerror', (e) => logs.push(`[${name}] pageerror ${e.message}`))
  const cdp = await context.newCDPSession(page)
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const tag = [slug, week && `w${week}`, lang === 'ru' && 'ru', process.env.REDUCED && 'reduced', process.env.QUALITY === 'low' && 'low', keyboard && 'keyboard'].filter(Boolean).join('-')

  await page.goto(`${base}?lang=${lang}&labels=1`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__app?.getState().ready, null, { timeout: 120000 })
  if (process.env.QUALITY === 'low') await page.evaluate(() => window.__app.getState().setQuality('low'))
  await page.evaluate((week) => import('/src/gate/qa/mount.tsx').then((m) => m.mountGateForQa({ week })), week)
  await page.waitForFunction(() => window.__gate?.view.target.ok, null, { timeout: 60000, polling: 250 })
  await page.waitForTimeout(2500)

  const target = () => page.evaluate(() => ({ ...window.__gate.view.target }))
  const gateState = () => page.evaluate(() => window.__gate.store.getState().state)
  // the clock restarts with each drop: see it restart, then reach `sec`
  const waitSim = async (sec) => {
    await page.waitForFunction(() => window.__gate.view.clock < 1, null, { timeout: 60000, polling: 100 })
    await page.waitForFunction((t) => window.__gate.view.clock >= t, sec, { timeout: 180000, polling: 200 })
  }
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, radiusX: 8, radiusY: 8, force: 1 }] })
  const shot = (label) =>
    keep.some((k) => label.endsWith(k)) ? page.screenshot({ path: `${out}/${tag}-${label}.jpg`, type: 'jpeg', quality: 80 }) : null

  for (const id of substances) {
    await page.evaluate(() => window.__gate.store.getState().reset())
    await page.waitForTimeout(900)
    await shot(`${id}-1-idle`)

    if (keyboard) {
      // keyboard path: focus the substance's send button, press Enter, it flies to the villus
      await page.locator(`[data-send="${id}"]`).focus()
      await page.keyboard.press('Enter')
      await page.waitForTimeout(260)
      await shot(`${id}-2-flying`)
      await page.waitForFunction(() => window.__gate.store.getState().state.kind === 'crossing', null, { timeout: 30000 })
      await waitSim(crossSim)
      const st = await gateState()
      if (st.kind !== 'crossing' || st.substance !== id) logs.push(`[${name}] keyboard ${id}: expected crossing, got ${JSON.stringify(st)}`)
      await shot(`${id}-3-crossing`)
      console.log(`${tag} ${id}: ${st.kind}`)
      continue
    }
    // a real touch drag; if the drop did not register (it happens rarely under the slow software
    // renderer), say so and drag again once
    for (let attempt = 0; attempt < 2; attempt++) {
      const chip = await page.locator(`[data-substance="${id}"]`).boundingBox()
      const t = await target()
      if (!chip || !t.ok) throw new Error(`no chip or villus target for ${id}: ${JSON.stringify(t)}`)
      const sx = chip.x + chip.width / 2, sy = chip.y + chip.height / 2
      // the substance rides 58 px above the finger: aim the substance, not the finger, at the villus
      const ex = t.cx + (substances.indexOf(id) % 2 ? 14 : -14), ey = t.cy + 58
      await touch('touchStart', sx, sy)
      const steps = 26
      for (let k = 1; k <= steps; k++) {
        const f = k / steps
        const e = f * f * (3 - 2 * f)
        await touch('touchMove', sx + (ex - sx) * e + Math.sin(f * Math.PI) * 30, sy + (ey - sy) * e)
        await page.waitForTimeout(16)
      }
      await page.waitForTimeout(450)
      const state = await gateState()
      if (state.kind !== 'dragging') logs.push(`[${name}] ${id}: expected dragging, got ${JSON.stringify(state)}`)
      if (attempt === 0) await shot(`${id}-2-drag`)
      await touch('touchEnd', ex, ey)
      const landed = await page
        .waitForFunction((s) => { const g = window.__gate.store.getState().state; return g.kind === 'crossing' && g.substance === s }, id, { timeout: 8000 })
        .then(() => true, () => false)
      if (landed) break
      logs.push(`[${name}] ${id}: the drop did not register (attempt ${attempt + 1}), state ${JSON.stringify(await gateState())}`)
      await page.evaluate(() => window.__gate.store.getState().reset())
      await page.waitForTimeout(900)
    }
    await waitSim(crossSim)
    const after = await gateState()
    if (after.kind !== 'crossing' || after.substance !== id) logs.push(`[${name}] ${id}: expected crossing, got ${JSON.stringify(after)}`)
    await shot(`${id}-3-crossing`)
    if (process.env.EXTRA) {
      await page.waitForFunction((t) => window.__gate.view.clock >= t, crossSim + 4, { timeout: 180000, polling: 200 })
      await shot(`${id}-4-later`)
    }
    console.log(`${tag} ${id}: ${after.kind}`)
  }
  await context.close()
}

if (logs.length) console.log(logs.join('\n'))
await browser.close()
