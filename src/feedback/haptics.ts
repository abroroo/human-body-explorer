/**
 * Haptics through the Vibration API: a few short, gentle patterns. A no-op where the API is
 * missing (iOS Safari) or blocked, when feedback is off, and while the page is hidden.
 * Stateless. Owner after the foundation: workstream F (patterns may be tuned; ids are a contract).
 */
import { useProfile } from '../shared/profile'
import type { HapticId } from '../shared/types'

/** Milliseconds: vibrate, pause, vibrate, ... Kept short: haptics confirm, they never alarm. */
export const HAPTIC_PATTERNS: Record<HapticId, number | number[]> = {
  tap: 8,
  select: 12,
  detent: 4,
  success: [10, 40, 14],
  heartbeat: [14, 110, 9],
}

export const hapticsSupported = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'

export function haptic(id: HapticId) {
  if (!hapticsSupported()) return
  if (!useProfile.getState().feedback) return
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
  try {
    navigator.vibrate(HAPTIC_PATTERNS[id])
  } catch {
    /* blocked without a user gesture: ignore */
  }
}
