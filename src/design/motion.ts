/**
 * Motion helpers shared by the DOM and the 3D scene, built on the tokens. Pure except the
 * reduced-motion hook. Owner: workstream F.
 *
 * In a useFrame loop: `const k = tween(elapsed, DURATION.scene, 'inOut')` for a timed move,
 * `x = damp(x, target, DAMPING.settle, dt)` for a value that follows a target. In CSS: the
 * `--dur-*` and `--ease-*` variables of css.ts.
 */
import { useSyncExternalStore } from 'react'
import { DURATION, EASE, EXIT_RATIO, STAGGER, STAGGER_MAX, type DurationName, type EaseName } from './tokens'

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
export const ease = Object.fromEntries(
  (Object.keys(EASE) as EaseName[]).map((name) => {
    const [x1, y1, x2, y2] = EASE[name]
    return [name, cubicBezier(x1, y1, x2, y2)]
  }),
) as Record<EaseName, (t: number) => number>

/** The token curves as CSS timing functions. */
export const cssEase = (name: EaseName) => `cubic-bezier(${EASE[name].join(', ')})`

/**
 * Frame-rate independent approach of `current` to `target` (exponential smoothing); `lambda` is
 * how fast (about 1/seconds to cover most of the way; use a DAMPING token). Use instead of
 * `x += (t - x) * 0.1`.
 */
export const damp = (current: number, target: number, lambda: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-lambda * dt))

const clamp01 = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x)

/** Linear progress of a timed move, clamped to 0..1 (a zero duration is already done). */
export const progress = (elapsed: number, duration: number) => (duration > 0 ? clamp01(elapsed / duration) : 1)

/** Eased progress of a timed move: 0 at the start, 1 once `duration` seconds have passed. */
export const tween = (elapsed: number, duration: number, curve: EaseName = 'standard') =>
  ease[curve](progress(elapsed, duration))

/** Seconds to leave: things leave faster than they came (EXIT_RATIO of the entering time). */
export const exitDuration = (name: DurationName) => DURATION[name] * EXIT_RATIO

/**
 * Seconds for a movement (travel, zoom, camera flight). Under reduced motion it never takes longer
 * than a crossfade, and the caller swaps the travel for a fade. Fades of opacity alone keep their
 * DURATION: they are not motion.
 */
export const motionDuration = (name: DurationName, reduced: boolean) =>
  reduced ? Math.min(DURATION[name], DURATION.crossfade) : DURATION[name]

/**
 * Delay (seconds) of item `index` of `count` appearing in sequence: STAGGER apart, squeezed so the
 * whole sequence never takes longer than STAGGER_MAX.
 */
export function staggerDelay(index: number, count: number) {
  if (count <= 1 || index <= 0) return 0
  const step = Math.min(STAGGER, STAGGER_MAX / (count - 1))
  return Math.min(index, count - 1) * step
}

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
