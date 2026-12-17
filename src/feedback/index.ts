import { playCue } from './audio'
import { haptic } from './haptics'
import type { CueId, HapticId } from '../shared/types'

export { audioRunning, playCue, unlockAudio } from './audio'
export { haptic, HAPTIC_PATTERNS, hapticsSupported } from './haptics'

/**
 * One call for the common case: a sound cue and, optionally, its vibration. Call it once per user
 * action (the audio layer drops a second, lesser cue in the same moment anyway). Usual pairings:
 * pick + select, detent + detent, arrive + success, heartbeat + heartbeat; tap and open/close
 * usually without a vibration.
 */
export function feedback(cue: CueId, vibration?: HapticId) {
  playCue(cue)
  if (vibration) haptic(vibration)
}
