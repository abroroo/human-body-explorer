import { describe, expect, it } from 'vitest'
import { AA_TEXT, contrastRatio, parseColor } from './contrast'
import { COLOR, ELEVATION, LAYER, RADIUS, SPACE, TEXT_COLORS, TEXT_SURFACES, TOUCH_MIN, TYPE, TYPE_STEPS } from './tokens'

describe('contrast helper', () => {
  it('matches known WCAG ratios', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5)
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  })

  it('composites translucent surfaces over the backdrop first', () => {
    // half-transparent black over white is mid grey
    expect(contrastRatio('#ffffff', 'rgba(0, 0, 0, 0.5)')).toBeCloseTo(contrastRatio('#ffffff', '#808080'), 1)
    expect(() => parseColor('hsl(0 0% 0%)')).toThrow()
  })
})

describe('colour tokens', () => {
  it('every text colour meets AA on every surface it may sit on, even over white', () => {
    for (const fg of TEXT_COLORS)
      for (const bg of TEXT_SURFACES) {
        const ratio = contrastRatio(COLOR[fg], COLOR[bg])
        expect(ratio, `${fg} on ${bg}: ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(AA_TEXT)
      }
  })

  it('text on an accent fill meets AA; the focus ring stands out from the background', () => {
    expect(contrastRatio(COLOR.onAccent, COLOR.accent)).toBeGreaterThanOrEqual(AA_TEXT)
    expect(contrastRatio(COLOR.focus, COLOR.bg)).toBeGreaterThanOrEqual(3)
  })

  it('a raised surface stands a visible step above the background', () => {
    expect(contrastRatio(COLOR.bgRaised, COLOR.bg)).toBeGreaterThanOrEqual(1.2)
    expect(contrastRatio(COLOR.bgRaised, COLOR.bgDeep)).toBeGreaterThan(contrastRatio(COLOR.bgRaised, COLOR.bg))
  })

  it('has no pure black or pure white surface or text', () => {
    for (const [name, c] of Object.entries(COLOR)) {
      const [r, g, b, a] = parseColor(c)
      if (a < 1) continue // tints and lines are translucent by design
      expect(r + g + b, name).toBeGreaterThan(0)
      expect(r + g + b, name).toBeLessThan(765)
    }
  })

  it('keeps the urgent red apart from the accent', () => {
    const hue = (css: string) => {
      const [r, g, b] = parseColor(css).map((x) => x / 255)
      const max = Math.max(r, g, b), min = Math.min(r, g, b)
      const d = max - min
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
      return (h * 60 + 360) % 360
    }
    expect(Math.abs(hue(COLOR.accent) - hue(COLOR.urgent))).toBeGreaterThanOrEqual(12)
  })
})

describe('type, space and shape tokens', () => {
  it('the type scale rises, captions stay legible and phone captions use 17 px', () => {
    const sizes = TYPE_STEPS.map((s) => TYPE[s].size)
    expect([...sizes].sort((a, b) => a - b)).toEqual(sizes)
    expect(TYPE.caption.size).toBeGreaterThanOrEqual(13)
    expect(TYPE.lead.size).toBe(17)
  })

  it('every line height lands on a whole pixel and leaves room for Cyrillic marks', () => {
    for (const s of TYPE_STEPS) {
      const px = TYPE[s].size * TYPE[s].line
      expect(Math.abs(px - Math.round(px)), s).toBeLessThan(1e-9)
      expect(TYPE[s].line, s).toBeGreaterThanOrEqual(1.15)
    }
  })

  it('names fonts that carry Cyrillic and downloads none', () => {
    expect(TYPE.family).toMatch(/-apple-system/)
    expect(TYPE.family).toMatch(/Roboto/)
    expect(TYPE.family).toMatch(/sans-serif$/)
    expect(TYPE.family).not.toMatch(/url\(/)
  })

  it('spacing sits on a 4 px grid (plus a hairline step) and radii and layers rise', () => {
    for (const [k, v] of Object.entries(SPACE)) if (k !== 'xxs') expect(v % 4, k).toBe(0)
    const radii = Object.values(RADIUS)
    expect([...radii].sort((a, b) => a - b)).toEqual(radii)
    const layers = Object.values(LAYER)
    expect([...layers].sort((a, b) => a - b)).toEqual(layers)
    expect(TOUCH_MIN).toBeGreaterThanOrEqual(44)
  })

  it('elevation shadows use the navy shadow colour, never black', () => {
    for (const [k, v] of Object.entries(ELEVATION)) expect(v, k).not.toMatch(/rgba\(0, 0, 0/)
  })
})
