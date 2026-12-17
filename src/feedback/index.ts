import { playCue } from './audio'
import { haptic } from './haptics'
import type { CueId, HapticId } from '../shared/types'

export { audioRunning, playCue, unlockAudio } from './audio'
export { haptic, HAPTIC_PATTERNS, hapticsSupported } from './haptics'

/** One call for the common case: a sound cue and, optionally, its vibration. */
export function feedback(cue: CueId, vibration?: HapticId) {
  playCue(cue)
  if (vibration) haptic(vibration)
}
