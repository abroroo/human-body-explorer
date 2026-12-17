// Walks the Inside Nine shell end to end at a phone size and screenshots every screen and step:
// first paint, the plate, the first journey, drag to now (dragging, set, typed), home, every card,
// a question, a meal and the gate, the red flags, a scrubbed week, a reload, settings and delete
// everything (then checks that IndexedDB and localStorage are empty, and logs any request to
// another origin).
//
//   npm run dev
//   node docs/screens/a-shell/walk.mjs <outDir> [Reference | "iPhone 13" | "Pixel 7"] [en | ru]
//
// Reference is 390 x 844 (the plan's design size). Env: URL (default http://localhost:5173/), RM=1
// for reduced motion. Headless Chromium draws WebGL in software: never read frame rates from it.
import { createRequire } from 'node:module'
import fs from 'node:fs'
const require = createRequire(process.cwd() + '/package.json')
const { chromium, devices } = require('playwright')
const [out, deviceName = 'iPhone 13', lang = 'en'] = process.argv.slice(2)
const base = process.env.URL ?? 'http://localhost:5173/'
fs.mkdirSync(out, { recursive: true })
const dev = deviceName === 'Reference' ? { ...devices['iPhone 13'], viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 } } : { ...devices[deviceName] }
delete dev.defaultBrowserType
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await browser.newContext({ ...dev, reducedMotion: process.env.RM ? 'reduce' : 'no-preference' })
const page = await ctx.newPage()
const logs = []
page.on('console', (m) => { if (m.type() === 'error') logs.push(`[console] ${m.text()}`) })
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
page.on('request', (r) => { const u = new URL(r.url()); if (!['localhost', '127.0.0.1'].includes(u.hostname) && u.protocol.startsWith('http')) logs.push(`[third-party] ${r.url()}`) })
const tag = `${deviceName.replace(/\s+/g, '').toLowerCase()}-${lang}`
let n = 0
// software WebGL runs at a few frames a second: jump to a tour's last (held) step instead of waiting
const toEnd = async () => {
  await page.evaluate(() => import('/src/tours/index.ts').then((m) => { const s = window.__app.getState(); const t = m.TOUR_BY_ID[s.tour.id]; s.setStep(t.steps.length - 1) }))
  await page.waitForTimeout(1200)
}
const shot = async (name, wait = 900) => {
  await page.waitForTimeout(wait)
  const file = `${out}/${tag}-${String(n++).padStart(2, '0')}-${name}.png`
  await page.screenshot({ path: file })
  console.log('saved', file)
}
const ready = () => page.waitForFunction(() => window.__app?.getState().ready, null, { timeout: 120000 })
const btn = (name) => page.getByRole('button', { name, exact: false }).first()
const T = lang === 'ru'
  ? { yogurt: 'Йогурт', next: 'Дальше: ваш срок', cont: 'Продолжить', type: 'Ввести дату', use: 'Готово', baby: 'Малыш', body: 'Ваше тело', plate: 'Тарелка', close: 'Закрыть', belly: 'Живот', wrong: 'Что-то беспокоит', settings: 'Настройки', del: 'Удалить всё', back: 'Назад', crosses: 'Что проходит', chest: 'Грудь' }
  : { yogurt: 'Yogurt', next: 'Next: your week', cont: 'Continue', type: 'Type a due date', use: 'Use this date', baby: 'Baby', body: 'Your body', plate: 'Plate', close: 'Close', belly: 'Belly', wrong: 'Something feels wrong', settings: 'Settings', del: 'Delete everything', back: 'Back', crosses: 'What crosses', chest: 'Chest' }

await page.goto(`${base}?quality=high&lang=${lang}`)
await shot('first-paint', 250)
await ready()
await shot('plate', 2500)
await btn(T.yogurt).click()
await shot('journey', 1500)
// wait for the journey to finish (stub: a few seconds)
await toEnd()
await shot('journey-done', 800)
await btn(T.next).click()
await shot('week', 1500)
// drag the week from wherever it is to the 24 tick
const track = page.getByRole('slider').first()
const box = await track.boundingBox()
const inner = { x: box.x + 24, w: box.width - 48 }
const xOf = (w) => inner.x + ((w - 4) / 36) * inner.w
const y = box.y + 22
await page.mouse.move(xOf(20), y)
await page.mouse.down()
for (let w = 20; w <= 31; w += 0.5) await page.mouse.move(xOf(w), y)
await shot('week-dragging', 400)
for (let w = 31; w >= 24; w -= 0.5) await page.mouse.move(xOf(w), y)
await page.mouse.up()
await shot('week-set', 1200)
await btn(T.type).click()
await page.keyboard.type(lang === 'ru' ? '14.05.2027' : '05/14/2027')
await shot('week-typed', 600)
await btn(T.use).click()
await shot('week-typed-set', 800)
await btn(T.cont).click()
await shot('home', 2200)
await page.locator('.app-anchor--baby').click()
await shot('baby-card', 2200)
await page.locator('.app-sheet-close').first().click()
await page.locator('.app-anchor--body').click()
await shot('body-card', 2000)
await page.locator('.app-chip', { hasText: T.belly }).click()
await shot('body-belly', 2200)
await page.locator('.app-chip', { hasText: T.chest }).click()
await shot('body-chest', 2200)
await page.locator('.app-question').first().click()
await shot('question', 1800)
await toEnd()
await shot('question-done', 800)
await page.keyboard.press('Escape')
await page.locator('.app-sheet-close').first().click()
await page.locator('.app-anchor--plate').click()
await shot('plate-card', 1800)
await page.locator('.app-food--grid').nth(2).click()
await toEnd()
await shot('meal-done', 800)
await btn(T.crosses).click()
await shot('gate', 1800)
await page.keyboard.press('Escape')
await page.locator('.app-sheet-close').first().click()
await shot('home-again', 1500)
await btn(T.wrong).click()
await shot('safety', 1400)
await page.locator('.app-sheet-close').first().click()
// scrub the 40-week body at home
const ruler = page.getByRole('slider').first()
const rb = await ruler.boundingBox()
await page.mouse.move(rb.x + rb.width * 0.5, rb.y + rb.height / 2)
await page.mouse.down()
await page.mouse.move(rb.x + rb.width * 0.85, rb.y + rb.height / 2, { steps: 8 })
await page.mouse.up()
await shot('home-scrubbed', 1500)
await page.reload()
await ready()
await shot('home-after-reload', 2500)
await btn(T.settings).click()
await shot('settings', 1200)
// pause week content, look at the paused home, then come back to settings
await page.locator('.app-toggle').first().click()
await page.locator('.app-settings-top .app-icon-btn').click()
await shot('paused-home', 3000)
await btn(T.settings).click()
await page.waitForTimeout(800)
await page.locator('.app-about summary').click()
await shot('settings-about', 500)
await btn(T.del).click()
await shot('settings-confirm', 500)
await page.locator('.app-confirm .app-btn--primary').click()
await shot('after-delete', 1800)
const left = await page.evaluate(async () => ({ dbs: (await indexedDB.databases()).map((d) => d.name), ls: Object.keys(localStorage) }))
console.log('after delete:', JSON.stringify(left))
if (logs.length) console.log(logs.slice(0, 20).join('\n'))
await browser.close()
