import { describe, expect, it } from 'vitest'
import { COLOR } from '../design/tokens'
import { SUBSTANCE_INFO } from './substances'
import { GATE_SUBSTANCES } from './types'

const channel = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const linear = (hex: string) => [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255))
const luminance = (hex: string) => {
  const [r, g, b] = linear(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** CIELAB (D65) */
function lab(hex: string): [number, number, number] {
  const [r, g, b] = linear(hex)
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]
}
const deltaE = (a: string, b: string) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]))

describe('substance colours', () => {
  it('keep every pair of gate substances clearly apart', () => {
    // CIE76 distance; 35 leaves room above the closest pair (glucose and iron, about 42) and
    // rejects the old caffeine orange-brown, which sat about 25 from iron
    for (const a of GATE_SUBSTANCES)
      for (const b of GATE_SUBSTANCES) if (a < b) expect(deltaE(SUBSTANCE_INFO[a].color, SUBSTANCE_INFO[b].color), `${a} vs ${b}`).toBeGreaterThan(35)
  })

  it('stand out from the background (at least 3:1, the rule for graphics)', () => {
    const bg = luminance(COLOR.bg)
    for (const id of GATE_SUBSTANCES) expect((luminance(SUBSTANCE_INFO[id].color) + 0.05) / (bg + 0.05), id).toBeGreaterThanOrEqual(3)
  })
})
