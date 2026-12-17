import type { ComponentType } from 'react'
import type { EffectProps } from '../tours/effects'

/**
 * Workstream D's tour effects, spread into tours/effects/index.ts. Types start with 'gate:'.
 * Specs: shared/types.ts PlacentaVillusSpec ('gate:villus', used in C's journeys) and
 * PlacentaGateSpec ('gate:interactive'). STUB: registered as no-ops.
 */
const Noop = () => null

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GATE_EFFECTS: Record<string, ComponentType<EffectProps<any>>> = {
  'gate:villus': Noop,
  'gate:interactive': Noop,
}
