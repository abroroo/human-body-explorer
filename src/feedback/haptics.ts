/**
 * Haptics through the Vibration API: a few short, gentle patterns. A clean no-op where the API is
 * missing (iOS Safari, desktop Safari, Firefox on desktop), before the user has touched the page
 * (Chrome blocks it and logs a warning), when feedback is off, and while the page is hidden.
 * A pattern that stands for a fact about the baby (the heartbeat) waits for the week the content
 * gives for it and keeps a slow pace (gates.ts). The only memory is when each pattern last ran,
 * for that pace: transient, never app state. Owner: workstream F (patterns may be tuned; ids are a
 * contract).
 *
 * The Web API cannot set strength, only on and off times, and Android drives the motor at its
 * default strength. So restraint lives in the timing: single pulses of 7 to 16 ms (a tick, not a
 * buzz; below about 10 ms some older motors do not spin up at all, which is acceptable for the
 * lightest cues), never more than two pulses, never longer than 150 ms in all. Haptics confirm,
 * they never alarm. Not yet tuned on a phone: the values follow Android's own click and tick
 * effects (about 10 to 20 ms).
 */
import { useProfile } from '../shared/profile'
import type { HapticId } from '../shared/types'
import { HAPTIC_MIN_GAP, hapticFitsWeek } from './gates'

/** Milliseconds: vibrate, pause, vibrate, ... */
export const HAPTIC_PATTERNS: Record<HapticId, number | number[]> = {
  /** a light tick for a meaningful tap (not every button) */
  tap: 10,
  /** choosing something: a food, a substance, a body region */
  select: 14,
  /** the week drag passing a key week: the lightest tick */
  detent: 7,
  /** something completed (the meal reached the baby): two soft taps, the second lighter */
  success: [12, 70, 9],
  /** one illustrative heartbeat, lub then a lighter dub; a caller that repeats it sets a slow pace */
  heartbeat: [16, 120, 10],
}

export const hapticsSupported = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'

/** False only where the browser says the user has not interacted yet (vibrate would be blocked). */
const userHasInteracted = () => {
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation
  return activation ? activation.hasBeenActive : true
}

/** when each pattern last ran (s), for the patterns that keep a pace */
const lastRun: Partial<Record<HapticId, number>> = {}
const nowSeconds = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000

/**
 * Vibrates if allowed; otherwise does nothing. Never throws. `week` (default: the scene week)
 * silences a pattern that stands for a fact not yet true at that week.
 */
export function haptic(id: HapticId, opts: { week?: number } = {}) {
  if (!hapticsSupported()) return
  if (!useProfile.getState().feedback) return
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
  if (!userHasInteracted()) return
  const pattern = HAPTIC_PATTERNS[id]
  if (pattern === undefined || !hapticFitsWeek(id, opts.week)) return
  const gap = HAPTIC_MIN_GAP[id]
  const now = nowSeconds()
  const prev = lastRun[id]
  if (gap !== undefined && prev !== undefined && now - prev < gap) return
  try {
    navigator.vibrate(pattern)
    lastRun[id] = now
  } catch {
    /* blocked or unsupported: ignore */
  }
}
