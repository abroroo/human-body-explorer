import type { ComponentType } from 'react'
import type { EffectProps } from '../tours/effects'

/**
 * Workstream B's tour effects, spread into tours/effects/index.ts. Types start with 'anatomy:'.
 * Specs of the ones other workstreams use are in shared/types.ts (BabyFocusSpec, KickSpec).
 * STUB: registered as no-ops so journeys that use them play without warnings.
 */
const Noop = () => null

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ANATOMY_EFFECTS: Record<string, ComponentType<EffectProps<any>>> = {
  'anatomy:babyFocus': Noop,
  'anatomy:kick': Noop,
}
