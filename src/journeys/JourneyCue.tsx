import { useEffect } from 'react'
import { useApp } from '../core/store'
import { feedback, playCue } from '../feedback'
import type { EffectProps } from '../tours/effects'
import type { JourneyCueSpec } from './specs'

/** the step that last sounded (tour id, step and epoch), so a step sounds once even when React mounts it twice */
let lastSounded = ''

/**
 * 'journey:cue': the sound of reaching a stop, and of the ending (F's cues). Plays once when its
 * step starts while the journey plays; a paused journey stepped by hand stays quiet (the journey
 * bar's own tap is that action's one sound). Silent before the first gesture and when feedback is
 * off: the audio layer gates every cue.
 */
export function JourneyCue({ spec }: EffectProps<JourneyCueSpec>) {
  useEffect(() => {
    const { tour } = useApp.getState()
    const key = `${tour.id}:${tour.step}:${tour.epoch}`
    if (!tour.playing || key === lastSounded) return
    lastSounded = key
    if (spec.haptic) feedback(spec.cue, spec.haptic)
    // `progress` lets F's stop cue climb the scale along the journey
    else playCue(spec.cue, { progress: spec.progress })
  }, [spec])
  return null
}
