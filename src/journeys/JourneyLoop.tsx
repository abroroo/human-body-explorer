import type { ComponentType } from 'react'
import { usePrefersReducedMotion } from '../design/motion'
import type { EffectProps } from '../tours/effects'
import { Jaw, Pulse, Waves } from '../tours/effects/Motion'
import type { JourneyLoopSpec } from './specs'

/**
 * 'journey:loop': a looping engine effect (heartbeat, churning waves, chewing) that stops under
 * reduced motion, where the craft bar allows no auto-playing loops. The journey's story is carried
 * by the particles and captions, so nothing is lost when the loop is still.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const LOOPS: Record<string, ComponentType<EffectProps<any>>> = { pulse: Pulse, waves: Waves, jaw: Jaw }

export function JourneyLoop({ spec }: EffectProps<JourneyLoopSpec>) {
  const reducedMotion = usePrefersReducedMotion()
  const Loop = LOOPS[spec.loop.type]
  if (reducedMotion || !Loop) return null
  return <Loop spec={spec.loop} />
}
