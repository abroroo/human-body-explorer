import type { Vec3 } from '../core/types'
import type { CueId, HapticId, Journey, SubstanceId } from '../shared/types'
import type { EffectSpec, TourStep } from '../tours/types'

/**
 * A journey's step, with the journey bar's fields (`role`, `glance`, `hold`, now on TourStep).
 * Kept for the shell, which reads steps through it; it can go once the shell reads
 * `journey.steps[index]` directly.
 */
export const journeyStep = (journey: Journey, index: number): TourStep | undefined => journey.steps[index]

/** @deprecated The journey fields are on TourStep now; use TourStep. Kept until the shell drops it. */
export type JourneyStep = TourStep

/** 'journey:flow': instanced particles on a named flow, adapted to quality and reduced motion. */
export interface JourneyFlowSpec extends EffectSpec {
  type: 'journey:flow'
  flow: string
  count?: number
  size?: number
  speed?: number
  color?: string
  /** one colour per particle kind (in a journey: one per substance, from SUBSTANCE_INFO) */
  palette?: string[]
  spread?: number
  emissive?: number
  geometry?: 'sphere' | 'disc' | 'cube'
  prewarm?: boolean
  /** follow the pregnancy displacement; false for paths already in pregnant space */
  deform?: boolean
}

/** 'journey:loop': a looping engine effect that stops under reduced motion. */
export interface JourneyLoopSpec extends EffectSpec {
  type: 'journey:loop'
  loop: EffectSpec
}

/** 'journey:vessels': faint tubes along a flow that has no vessel mesh of its own (the lymph route). */
export interface JourneyVesselsSpec extends EffectSpec {
  type: 'journey:vessels'
  flow: string
  color: string
  opacity?: number
  /** label anchors on the drawn vessels (ids registered in effects.ts) */
  anchors?: Record<string, Vec3>
}

/** 'journey:villus': the food's substances crossing the gut villus, each on its own road (portal or lymph). */
export interface JourneyVillusSpec extends EffectSpec {
  type: 'journey:villus'
  substances: SubstanceId[]
}

/**
 * 'journey:cue': F's sound for reaching a stop (`progress` 0 to 1 along the journey, so the note
 * climbs), or for the ending (with a vibration). Plays once when its step starts while playing.
 */
export interface JourneyCueSpec extends EffectSpec {
  type: 'journey:cue'
  cue: CueId
  progress?: number
  haptic?: HapticId
}

/** Engine effects that loop for as long as a step lasts. */
export const LOOP_EFFECT_TYPES: readonly string[] = ['pulse', 'waves', 'jaw']

/** Particle counts of an effect spec, for the step budget (0 for effects without particles). */
export function particlesOf(e: EffectSpec): number {
  if (e.type === 'flow' || e.type === 'journey:flow') return Number(e.count ?? 60)
  return 0
}

/**
 * An engine effect of a reused tour step, as it plays inside a journey: particle flows go through
 * 'journey:flow' and loops through 'journey:loop', so both follow the render tier.
 */
export function adaptEffect(e: EffectSpec): EffectSpec {
  if (e.type === 'flow') return { ...e, type: 'journey:flow' }
  if (LOOP_EFFECT_TYPES.includes(e.type)) return { type: 'journey:loop', loop: e } satisfies JourneyLoopSpec
  return e
}
