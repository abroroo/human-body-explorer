import { describe, expect, it } from 'vitest'
import { DAMPING } from '../design/tokens'
import { followTo, STRETCH_MAX, stretchFor } from './drag'

const run = (dt: number, seconds: number, rate?: number) => {
  const p = { x: 0, y: 0, vx: 0, vy: 0 }
  let peak = 0
  for (let t = 0; t < seconds; t += dt) {
    followTo(p, 100, -40, dt, rate)
    peak = Math.max(peak, p.x)
  }
  return { p, peak }
}

describe('drag follow', () => {
  it('reaches the finger at 60 fps without overshooting', () => {
    const { p, peak } = run(1 / 60, 0.6)
    expect(p.x).toBeCloseTo(100, 1)
    expect(p.y).toBeCloseTo(-40, 1)
    expect(peak).toBeLessThanOrEqual(100)
  })

  it('is the same path at 20 fps as at 120 fps (frame-rate independent)', () => {
    const slow = run(0.05, 0.2).p.x
    const fast = run(1 / 120, 0.2).p.x
    expect(Math.abs(slow - fast)).toBeLessThan(3)
  })

  it('settles more slowly than it follows', () => {
    const follow = run(1 / 60, 0.1).p.x
    const settle = run(1 / 60, 0.1, DAMPING.settle).p.x
    expect(settle).toBeLessThan(follow)
  })

  it('reports its velocity for the stretch, which is bounded', () => {
    const p = { x: 0, y: 0, vx: 0, vy: 0 }
    followTo(p, 300, 0, 1 / 60)
    expect(p.vx).toBeGreaterThan(0)
    expect(stretchFor(p.vx, p.vy)).toBeGreaterThan(0)
    expect(stretchFor(1e6, 0)).toBe(STRETCH_MAX)
  })

  it('ignores a zero or invalid step', () => {
    const p = { x: 5, y: 5, vx: 1, vy: 1 }
    followTo(p, 0, 0, 0)
    followTo(p, 0, 0, Number.NaN)
    expect(p).toEqual({ x: 5, y: 5, vx: 1, vy: 1 })
  })
})
