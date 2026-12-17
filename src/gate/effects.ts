import { createElement, lazy, Suspense, type ComponentType } from 'react'
import type { PlacentaGateSpec, PlacentaVillusSpec } from '../shared/types'
import type { EffectProps } from '../tours/effects'

/**
 * Workstream D's tour effects, spread into tours/effects/index.ts. Types start with 'gate:'.
 * The close-up is loaded on demand (its own chunk) behind its own Suspense, so the rest of the
 * scene never waits for it.
 *   gate:interactive  the placenta gate (PlacentaGateSpec): drag a substance onto the villus
 *   gate:villus       a journey's placenta stop (PlacentaVillusSpec): its substances crossing
 */
const Villus = lazy(() => import('./PlacentaVillus').then((m) => ({ default: m.PlacentaVillus })))

function GateInteractive(_props: EffectProps<PlacentaGateSpec>) {
  return createElement(Suspense, { fallback: null }, createElement(Villus, { mode: { kind: 'interactive' } }))
}

function GateVillus({ spec }: EffectProps<PlacentaVillusSpec>) {
  const substances = Array.isArray(spec.substances) ? spec.substances : []
  return createElement(Suspense, { fallback: null }, createElement(Villus, { mode: { kind: 'journey', substances } }))
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GATE_EFFECTS: Record<string, ComponentType<EffectProps<any>>> = {
  'gate:villus': GateVillus,
  'gate:interactive': GateInteractive,
}
