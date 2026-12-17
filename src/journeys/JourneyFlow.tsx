import { useApp } from '../core/store'
import { usePrefersReducedMotion } from '../design/motion'
import type { EffectProps } from '../tours/effects'
import { Flow } from '../tours/effects/Flow'
import { ensureFlow } from './flows'
import type { JourneyFlowSpec } from './specs'
import { particleTier } from './tier'

/**
 * 'journey:flow': the engine's Flow effect (instanced particles on a named flow), adapted to the
 * render tier: low quality halves the particles, reduced motion makes them fewer and slower.
 * Flows of the pregnancy route are registered from their name on demand, so a journey still plays
 * after a reload or a hot update.
 */
export function JourneyFlow({ spec }: EffectProps<JourneyFlowSpec>) {
  const quality = useApp((s) => s.quality)
  const reducedMotion = usePrefersReducedMotion()
  ensureFlow(spec.flow)
  const { count, speed } = particleTier(spec.count ?? 60, spec.speed ?? 0.4, { quality, reducedMotion })
  return <Flow spec={{ ...spec, type: 'flow', count, speed }} />
}
