import { describe, expect, it } from 'vitest'
import { runtimeCss, tokenVariables } from './css'
import { cssEase, cubicBezier, damp, ease, exitDuration, motionDuration, progress, staggerDelay, tween } from './motion'
import { COLOR, DURATION, EASE, EXIT_RATIO, STAGGER, STAGGER_MAX, TYPE, type EaseName } from './tokens'

/** Speed of a curve at t, relative to linear motion (1 = linear). */
const speed = (f: (t: number) => number, t: number, h = 1e-3) => (f(Math.min(1, t + h)) - f(Math.max(0, t - h))) / (Math.min(1, t + h) - Math.max(0, t - h))

describe('motion', () => {
  it('matches the CSS curve at known points', () => {
    const linear = cubicBezier(0, 0, 1, 1)
    for (const t of [0, 0.25, 0.5, 0.9, 1]) expect(linear(t)).toBeCloseTo(t, 5)
    const easeCss = cubicBezier(0.25, 0.1, 0.25, 1) // CSS `ease`
    expect(easeCss(0.5)).toBeCloseTo(0.8024, 3)
  })

  it('every token curve starts at 0, ends at 1, never runs backwards and never overshoots', () => {
    for (const [name, f] of Object.entries(ease)) {
      expect(f(0), name).toBe(0)
      expect(f(1), name).toBe(1)
      let prev = 0
      for (let t = 0.01; t <= 1; t += 0.01) {
        expect(f(t), name).toBeGreaterThanOrEqual(prev - 1e-9)
        expect(f(t), name).toBeLessThanOrEqual(1 + 1e-9)
        prev = f(t)
      }
    }
  })

  it('every curve is calm: no jump at the start, a moderate peak speed, a soft landing', () => {
    for (const name of Object.keys(EASE) as EaseName[]) {
      const f = ease[name]
      let peak = 0
      for (let t = 0; t <= 1; t += 0.005) peak = Math.max(peak, speed(f, t))
      expect(speed(f, 0.0005), `${name} start`).toBeLessThanOrEqual(2)
      expect(peak, `${name} peak`).toBeLessThanOrEqual(3)
      if (name !== 'exit') expect(speed(f, 0.9995), `${name} landing`).toBeLessThan(0.1)
    }
    // leaving accelerates away instead of landing
    expect(speed(ease.exit, 0.9995)).toBeGreaterThan(speed(ease.exit, 0.0005))
  })

  it('damps independently of frame rate', () => {
    let a = 0, b = 0
    for (let i = 0; i < 60; i++) a = damp(a, 1, 4, 1 / 60)
    for (let i = 0; i < 30; i++) b = damp(b, 1, 4, 1 / 30)
    expect(a).toBeCloseTo(b, 10)
  })

  it('tweens from 0 to 1 over the duration, with the token curve', () => {
    expect(progress(-1, 1)).toBe(0)
    expect(progress(2, 1)).toBe(1)
    expect(progress(0, 0)).toBe(1)
    expect(tween(0, DURATION.scene, 'inOut')).toBe(0)
    expect(tween(DURATION.scene / 2, DURATION.scene, 'inOut')).toBeCloseTo(ease.inOut(0.5), 10)
    expect(tween(5, DURATION.scene, 'inOut')).toBe(1)
  })

  it('leaves faster than it enters, and reduced motion caps travel at a crossfade', () => {
    expect(exitDuration('base')).toBeCloseTo(DURATION.base * EXIT_RATIO, 10)
    expect(exitDuration('base')).toBeLessThan(DURATION.base)
    expect(motionDuration('scene', false)).toBe(DURATION.scene)
    expect(motionDuration('scene', true)).toBe(DURATION.crossfade)
    expect(motionDuration('quick', true)).toBe(DURATION.quick)
  })

  it('staggers in sequence and never stretches a long list', () => {
    expect(staggerDelay(0, 5)).toBe(0)
    expect(staggerDelay(1, 5)).toBeCloseTo(STAGGER, 10)
    expect(staggerDelay(11, 12)).toBeLessThanOrEqual(STAGGER_MAX + 1e-9)
    expect(staggerDelay(3, 1)).toBe(0)
    for (let i = 1; i < 40; i++) expect(staggerDelay(i, 40)).toBeGreaterThan(staggerDelay(i - 1, 40))
  })
})

describe('CSS variables', () => {
  it('publishes every token as a CSS variable', () => {
    const v = tokenVariables()
    expect(v['--color-bg']).toBe(COLOR.bg)
    expect(v['--color-text-muted']).toBe(COLOR.textMuted)
    expect(v['--dur-base']).toBe(`${Math.round(DURATION.base * 1000)}ms`)
    expect(v['--dur-base-exit']).toBe(`${Math.round(DURATION.base * EXIT_RATIO * 1000)}ms`)
    expect(v['--ease-standard']).toBe(cssEase('standard'))
    expect(Object.keys(v).filter((k) => k.startsWith('--ease-'))).toHaveLength(Object.keys(EASE).length)
    expect(Object.keys(v).filter((k) => k.startsWith('--color-'))).toHaveLength(Object.keys(COLOR).length)
    expect(v['--type-lead']).toBe(`400 17px/${+TYPE.lead.line.toFixed(4)} ${TYPE.family}`)
    expect(v['--layout-design-width']).toBe('390px')
    expect(v['--backdrop-panel']).toMatch(/^blur\(\d+px\) saturate\(\d+%\) brightness\(\d+%\)$/)
    for (const [k, val] of Object.entries(v)) expect(val, k).not.toMatch(/undefined|NaN/)
  })

  it('leaves the environment-dependent values to a stylesheet', () => {
    const css = runtimeCss()
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ :root \{ --motion-scale: 0; \} \}/)
    expect(css).toMatch(/\[data-quality='low'\] \{ --blur-panel: 0px;/)
    expect(css).toMatch(/--backdrop-panel: none;/)
    expect(tokenVariables()['--motion-scale']).toBeUndefined()
  })
})
