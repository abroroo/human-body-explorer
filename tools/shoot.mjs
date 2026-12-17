// Visual QA: screenshot app states.  node tools/shoot.mjs <outdir> <query>[@wait] ...
// e.g. node tools/shoot.mjs shots "tour=food-journey&step=2&t=4&pause=1@3500"
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright')
import fs from 'node:fs'

const [outDir, ...queries] = process.argv.slice(2)
const base = process.env.URL ?? 'http://localhost:5173/'
fs.mkdirSync(outDir, { recursive: true })
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: Number(process.env.W ?? 1440), height: Number(process.env.H ?? 900) }, deviceScaleFactor: Number(process.env.DPR ?? 1) })
const logs = []
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`) })
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
let i = 0
for (const item of queries) {
  const [q, wait] = item.split('@')
  await page.goto(`${base}?${q}`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__app?.getState().ready, null, { timeout: 120000 })
  await page.waitForTimeout(Number(wait ?? 3000))
  if (process.env.PRE) {
    await page.evaluate(process.env.PRE)
    await page.waitForTimeout(1500)
  }
  const name = `${String(i++).padStart(2, '0')}-${q.replace(/[^a-z0-9]+/gi, '_').slice(0, 60) || 'home'}.png`
  await page.screenshot({ path: `${outDir}/${name}` })
  console.log('saved', name)
  if (process.env.EVAL) console.log('  eval:', JSON.stringify(await page.evaluate(process.env.EVAL)))
}
if (logs.length) console.log(logs.slice(0, 30).join('\n'))
await browser.close()
