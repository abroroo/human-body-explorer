import { describe, expect, it } from 'vitest'
import { KEY_WEEKS } from '../shared/types'
import { detentRest, detentTicker, detentWeek } from './detents'
import { DETENT } from './tokens'

describe('week detents', () => {
  it('key weeks sit far enough apart that detents never overlap', () => {
    for (let i = 1; i < KEY_WEEKS.length; i++) expect(KEY_WEEKS[i] - KEY_WEEKS[i - 1]).toBeGreaterThan(2 * DETENT.radius)
  })

  it('the shown week is continuous, monotonic, held at a key week and free elsewhere', () => {
    let prev = detentWeek(4)
    for (let w = 4.001; w <= 40; w += 0.001) {
      const shown = detentWeek(w)
      expect(shown).toBeGreaterThanOrEqual(prev)
      expect(shown - prev).toBeLessThan(0.0015) // no jump: never faster than about 1.4 x the finger
      prev = shown
    }
    expect(detentWeek(20)).toBe(20)
    expect(detentWeek(18)).toBe(18)
    expect(detentWeek(20 + DETENT.radius)).toBeCloseTo(20 + DETENT.radius, 10)
    // near the key week the finger moves the week at `hold` of its speed
    expect((detentWeek(20.01) - 20) / 0.01).toBeCloseTo(DETENT.hold, 1)
  })

  it('a release inside a detent rests on the key week, anywhere else it stays', () => {
    expect(detentRest(23.7)).toBe(24)
    expect(detentRest(24.5)).toBe(24)
    expect(detentRest(22)).toBe(22)
    expect(detentRest(Number.NaN)).toBeNaN()
  })

  it('ticks once on entering a detent, not on touch-down inside one', () => {
    const tick = detentTicker(20.1)
    expect(tick(20.2)).toBeNull()
    expect(tick(21)).toBeNull()
    expect(tick(23.2)).toBeNull()
    expect(tick(23.5)).toBe(24)
    expect(tick(23.9)).toBeNull()
    expect(tick(24.3)).toBeNull()
  })

  it('a finger resting on the edge of a detent stays quiet', () => {
    const edge = 24 - DETENT.radius
    const tick = detentTicker(22)
    expect(tick(edge + 0.01)).toBe(24)
    for (let i = 0; i < 20; i++) expect(tick(edge + (i % 2 ? 0.02 : -0.02))).toBeNull()
  })

  it('ticks again after really leaving and coming back', () => {
    const tick = detentTicker(22)
    expect(tick(23.8)).toBe(24)
    expect(tick(26)).toBeNull()
    expect(tick(24.1)).toBe(24)
  })

  it('a fast move across several detents gives one tick, for the one nearest the finger', () => {
    const tick = detentTicker(10)
    expect(tick(29)).toBe(28)
    expect(tick(37)).toBe(32)
  })
})
