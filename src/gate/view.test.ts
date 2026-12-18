import { describe, expect, it } from 'vitest'
import { fitBox, overVillus } from './view'

describe('fitting the close-up into the free part of the screen', () => {
  const phoneFree = { top: 70, bottom: 520, left: 0, right: 390 }

  it('keeps the authored framing when the villus already fits (no movement on ordinary phones)', () => {
    const r = fitBox({ left: 120, right: 270, top: 90, bottom: 480 }, phoneFree)
    expect(r).toMatchObject({ scale: 1, moved: false })
  })

  it('grows it, centred, only when there is clearly more room', () => {
    const wide = { top: 70, bottom: 620, left: 0, right: 1400 }
    const r = fitBox({ left: 650, right: 750, top: 200, bottom: 400 }, wide)
    expect(r.moved).toBe(true)
    expect(r.scale).toBe(1.3)
    expect(fitBox({ left: 120, right: 270, top: 85, bottom: 505 }, phoneFree).moved).toBe(false)
  })

  it('shrinks and centres it on a short landscape screen, beside a side panel', () => {
    const landscapeFree = { top: 60, bottom: 382, left: 0, right: 460 }
    const r = fitBox({ left: 300, right: 540, top: 20, bottom: 640 }, landscapeFree)
    expect(r.moved).toBe(true)
    expect(r.scale).toBeLessThan(1)
    // the scaled box now fits the free height, and is centred in the free area
    expect(620 * r.scale).toBeLessThanOrEqual(322 - 20 + 1e-6)
    expect(r.cx).toBeCloseTo(230)
    expect(r.cy).toBeCloseTo(221)
  })

  it('moves it back into the free area when it sits off-centre, without shrinking it', () => {
    const r = fitBox({ left: 120, right: 270, top: 300, bottom: 600 }, phoneFree)
    expect(r.moved).toBe(true)
    expect(r.scale).toBeGreaterThanOrEqual(1)
    expect(r.cy).toBeCloseTo((70 + 520) / 2)
  })

  it('never shrinks below the floor, and ignores a degenerate area', () => {
    expect(fitBox({ left: 0, right: 1000, top: 0, bottom: 3000 }, phoneFree).scale).toBe(0.45)
    expect(fitBox({ left: 0, right: 100, top: 0, bottom: 100 }, { top: 0, bottom: 0, left: 0, right: 0 }).moved).toBe(false)
  })
})

describe('drop target', () => {
  it('counts a generous ellipse around the villus', () => {
    const t = { ok: true, cx: 200, cy: 300, rx: 60, ry: 140 }
    expect(overVillus(200, 300, t)).toBe(true)
    expect(overVillus(200 + 60 + 30, 300, t)).toBe(true)
    expect(overVillus(380, 300, t)).toBe(false)
    expect(overVillus(200, 300, { ...t, ok: false })).toBe(false)
  })
})
