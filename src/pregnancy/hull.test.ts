import { describe, expect, it } from 'vitest'
import { bellyTarget, feminize, HULL_WEEKS } from './hull'
import { eggCoords, uterusShape } from './uterus'

/** a crude torso: points on a vertical cylinder from the pelvis to the shoulders */
function torso(): Float32Array {
  const pts: number[] = []
  for (let y = -3.8; y <= 2.2; y += 0.1)
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 24) pts.push(Math.sin(a) * 1.5, y, Math.cos(a) * 1.1 - 0.1)
  return Float32Array.from(pts)
}

describe('body outline', () => {
  it('narrows the shoulders and waist and keeps every point finite', () => {
    const src = torso()
    const fem = feminize(src)
    expect(fem.length).toBe(src.length)
    for (const x of fem) expect(Number.isFinite(x)).toBe(true)
    const halfWidthAt = (a: Float32Array, y: number) => {
      let m = 0
      for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i + 1] - y) < 0.05) m = Math.max(m, Math.abs(a[i]))
      return m
    }
    expect(halfWidthAt(fem, 2.0)).toBeLessThan(halfWidthAt(src, 2.0))
    expect(halfWidthAt(fem, -1.15)).toBeLessThan(halfWidthAt(src, -1.15))
  })

  it('covers the uterus with the belly at every hull week', () => {
    const fem = feminize(torso())
    const out = new Float32Array(fem.length)
    const q: [number, number, number] = [0, 0, 0]
    for (const w of HULL_WEEKS) {
      bellyTarget(fem, w, out)
      const u = uterusShape(w)
      for (let i = 0; i < out.length; i += 3) {
        if (out[i + 2] < 0.1) continue
        expect(eggCoords(u, out[i], out[i + 1], out[i + 2], q), `w${w}`).toBeGreaterThan(1)
      }
    }
  })
})
