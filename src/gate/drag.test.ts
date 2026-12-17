import { describe, expect, it } from 'vitest'
import { springTo } from './drag'

const settle = (dt: number, seconds: number) => {
  const p = { x: 0, y: 0, vx: 0, vy: 0 }
  let peak = 0
  for (let t = 0; t < seconds; t += dt) {
    springTo(p, 100, -40, dt)
    peak = Math.max(peak, p.x)
  }
  return { p, peak }
}

describe('drag follow spring', () => {
  it('settles on the target at 60 fps, with a little give', () => {
    const { p, peak } = settle(1 / 60, 1)
    expect(p.x).toBeCloseTo(100, 1)
    expect(p.y).toBeCloseTo(-40, 1)
    expect(peak).toBeGreaterThan(100) // it overshoots a touch...
    expect(peak).toBeLessThan(106) // ...but never wobbles far
  })

  it('stays stable on a slow device (20 fps, the longest frame the overlay passes)', () => {
    const { p } = settle(0.05, 2)
    expect(Number.isFinite(p.x)).toBe(true)
    expect(p.x).toBeCloseTo(100, 1)
  })

  it('ignores a zero or invalid step', () => {
    const p = { x: 5, y: 5, vx: 1, vy: 1 }
    springTo(p, 0, 0, 0)
    springTo(p, 0, 0, Number.NaN)
    expect(p).toEqual({ x: 5, y: 5, vx: 1, vy: 1 })
  })
})
