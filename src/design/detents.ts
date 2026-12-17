/**
 * Soft detents for the week drag (round-1 item of BUILD_PLAN section 8, A and F): the week slows and
 * gathers as the finger passes a key week, gives one soft tick, and a release near it settles on it.
 *
 * Use in the drag (A):
 *   onPointerDown: ticker = detentTicker(rawWeek)
 *   onPointerMove: setScrubWeek(detentWeek(rawWeek)); if (ticker(rawWeek)) feedback('detent', 'detent')
 *   onRelease:     damp the shown week towards detentRest(rawWeek) (DAMPING.settle), then store it
 *
 * `detentWeek` and `detentRest` are pure. The ticker keeps one number between moves (the last key
 * week it ticked), which is transient drag state owned by the gesture, never app state.
 */
import { KEY_WEEKS } from '../shared/types'
import { DETENT } from './tokens'

type Detents = { radius: number; hold: number }

function nearestKey(week: number, keys: readonly number[]) {
  let best = keys[0]
  for (const k of keys) if (Math.abs(k - week) < Math.abs(best - week)) best = k
  return best
}

/**
 * The week to show for the finger's raw week. Inside `radius` of a key week the shown week moves
 * at `hold` of the finger's speed at the key week, easing back to the finger's speed at the edge
 * (a cubic Hermite with slopes hold → 1): continuous, monotonic, and equal to `raw` outside.
 */
export function detentWeek(raw: number, keys: readonly number[] = KEY_WEEKS, d: Detents = DETENT): number {
  if (!Number.isFinite(raw) || keys.length === 0) return raw
  const k = nearestKey(raw, keys)
  const off = raw - k
  const u = Math.abs(off) / d.radius
  if (u >= 1) return raw
  const s = d.hold
  const h = s * u ** 3 - 2 * s * u ** 2 + s * u - u ** 3 + 2 * u ** 2
  return k + Math.sign(off) * d.radius * h
}

/** Where a release comes to rest: the key week when released inside its detent, otherwise where it is. */
export function detentRest(raw: number, keys: readonly number[] = KEY_WEEKS, d: Detents = DETENT): number {
  if (!Number.isFinite(raw) || keys.length === 0) return raw
  const k = nearestKey(raw, keys)
  return Math.abs(raw - k) < d.radius ? k : raw
}

/**
 * A tick source for one drag. Call it with every raw week; it returns the key week to tick for (at
 * most one per call) or null. It ticks when the finger enters a key week's detent or skips across
 * it in one move, never on touch-down inside one, and not again for the same key week until the
 * finger has moved half a radius beyond its detent (so a resting, jittering finger stays quiet).
 */
export function detentTicker(startRaw: number, keys: readonly number[] = KEY_WEEKS, d: Detents = DETENT) {
  const rearm = d.radius * 1.5
  let prev = startRaw
  let last: number | null = null
  for (const k of keys) if (Math.abs(startRaw - k) < d.radius) last = k

  return (raw: number): number | null => {
    if (!Number.isFinite(raw)) return null
    if (last !== null && Math.abs(raw - last) > rearm) last = null
    const lo = Math.min(prev, raw)
    const hi = Math.max(prev, raw)
    let hit: number | null = null
    for (const k of keys) {
      // already ticked, or the move starts inside this detent (staying or leaving, not arriving)
      if (k === last || Math.abs(prev - k) < d.radius) continue
      const touched = hi > k - d.radius && lo < k + d.radius
      if (touched && (hit === null || Math.abs(k - raw) < Math.abs(hit - raw))) hit = k
    }
    prev = raw
    if (hit !== null) last = hit
    return hit
  }
}
