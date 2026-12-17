/**
 * Transient, per-frame inputs from B's tour effects to the renderer (BUILD_PLAN 4.2: a
 * module-level mutable object read in useFrame, never app state). Each effect writes while it is
 * mounted and clears what it wrote when it unmounts.
 */
import type { BabyPart, SubstanceId } from '../shared/types'

export const pregnancyFx = {
  /** anatomy:babyFocus: the part to light up (null = none), and the light colour */
  focus: null as BabyPart | null,
  focusColor: '#e8743b',
  /** 0..1, eased by the renderer */
  focusTarget: 0,
  focusSubstance: null as SubstanceId | null,
  /** anatomy:kick: 0..1 envelope of the current kick, and which leg (1 left, -1 right) */
  kick: 0,
  kickSide: 1 as 1 | -1,
}
