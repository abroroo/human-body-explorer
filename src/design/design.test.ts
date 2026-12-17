import { describe, expect, it } from 'vitest'
import { runtimeCss, tokenVariables } from './css'
import { cssEase, cubicBezier, damp, ease } from './motion'
import { COLOR, DURATION, EASE, TYPE } from './tokens'

describe('motion', () => {
  it('matches the CSS curve at known points', () => {
    const linear = cubicBezier(0, 0, 1, 1)
    for (const t of [0, 0.25, 0.5, 0.9, 1]) expect(linear(t)).toBeCloseTo(t, 5)
    const easeCss = cubicBezier(0.25, 0.1, 0.25, 1) // CSS `ease`
    expect(easeCss(0.5)).toBeCloseTo(0.8024, 3)
  })

  it('every token curve starts at 0, ends at 1 and never runs backwards', () => {
    for (const f of Object.values(ease)) {
      expect(f(0)).toBe(0)
      expect(f(1)).toBe(1)
      let prev = 0
      for (let t = 0.02; t <= 1; t += 0.02) {
        expect(f(t)).toBeGreaterThanOrEqual(prev - 1e-9)
        prev = f(t)
      }
    }
  })

  it('damps independently of frame rate', () => {
    let a = 0, b = 0
    for (let i = 0; i < 60; i++) a = damp(a, 1, 4, 1 / 60)
    for (let i = 0; i < 30; i++) b = damp(b, 1, 4, 1 / 30)
    expect(a).toBeCloseTo(b, 10)
  })
})

describe('CSS variables', () => {
  it('publishes every token as a CSS variable', () => {
    const v = tokenVariables()
    expect(v['--color-bg']).toBe(COLOR.bg)
    expect(v['--color-text-muted']).toBe(COLOR.textMuted)
    expect(v['--dur-base']).toBe(`${Math.round(DURATION.base * 1000)}ms`)
    expect(v['--ease-standard']).toBe(cssEase('standard'))
    expect(Object.keys(v).filter((k) => k.startsWith('--ease-'))).toHaveLength(Object.keys(EASE).length)
    expect(Object.keys(v).filter((k) => k.startsWith('--color-'))).toHaveLength(Object.keys(COLOR).length)
    expect(v['--type-lead']).toBe(`400 17px/${+TYPE.lead.line.toFixed(4)} ${TYPE.family}`)
    expect(v['--layout-design-width']).toBe('390px')
    for (const [k, val] of Object.entries(v)) expect(val, k).not.toMatch(/undefined|NaN/)
  })

  it('leaves the environment-dependent values to a stylesheet', () => {
    expect(runtimeCss()).toMatch(/\[data-quality='low'\] \{ --blur-panel: 0px;/)
  })
})
