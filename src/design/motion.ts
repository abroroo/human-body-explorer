/**
 * Motion helpers shared by the DOM and the 3D scene, built on the tokens. Pure except the
 * reduced-motion hook. Owner after the foundation: workstream F.
 */
import { useSyncExternalStore } from 'react'
import { EASE, type EaseName } from './tokens'

/** A cubic-bezier easing function, the same curve CSS uses for these control points. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by
  const x = (s: number) => ((ax * s + bx) * s + cx) * s
  const y = (s: number) => ((ay * s + by) * s + cy) * s
  const dx = (s: number) => (3 * ax * s + 2 * bx) * s + cx
  return (t: number) => {
    if (t <= 0) return 0
    if (t >= 1) return 1
    // Newton's method converges fast on most curves...
    let s = t
    for (let i = 0; i < 8; i++) {
      const err = x(s) - t
      if (Math.abs(err) < 1e-7) return y(s)
      const d = dx(s)
      if (Math.abs(d) < 1e-6) break
      s -= err / d
      if (s < 0 || s > 1) break
    }
    // ...and bisection (x is monotonic on [0, 1]) is the safe fallback where it does not
    let lo = 0, hi = 1
    s = t
    for (let i = 0; i < 40; i++) {
      if (x(s) < t) lo = s
      else hi = s
      s = (lo + hi) / 2
    }
    return y(s)
  }
}

/** The token curves as functions, for animating 3D values and uniforms. */
export const ease: Record<EaseName, (t: number) => number> = {
  standard: cubicBezier(...EASE.standard),
  enter: cubicBezier(...EASE.enter),
  exit: cubicBezier(...EASE.exit),
  inOut: cubicBezier(...EASE.inOut),
}

/** The token curves as CSS timing functions. */
export const cssEase = (name: EaseName) => `cubic-bezier(${EASE[name].join(', ')})`

/**
 * Frame-rate independent approach of `current` to `target` (exponential smoothing); `lambda` is
 * how fast (about 1/seconds to cover most of the way). Use instead of `x += (t - x) * 0.1`.
 */
export const damp = (current: number, target: number, lambda: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-lambda * dt))

// --- reduced motion ------------------------------------------------------------------------------

const QUERY = '(prefers-reduced-motion: reduce)'
const media = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(QUERY) : null)

/** The OS reduced-motion preference right now (an environment input, never stored). */
export const prefersReducedMotion = () => !!media()?.matches

function subscribe(cb: () => void) {
  const m = media()
  m?.addEventListener('change', cb)
  return () => m?.removeEventListener('change', cb)
}

/** React hook for the reduced-motion preference; follows changes live. */
export const usePrefersReducedMotion = () => useSyncExternalStore(subscribe, prefersReducedMotion, () => false)
