import type { ComponentType } from 'react'
import { GATE_EFFECTS } from '../../gate/effects'
import { JOURNEY_EFFECTS } from '../../journeys/effects'
import { ANATOMY_EFFECTS } from '../../pregnancy/effects'
import type { EffectSpec } from '../types'
import { Bolus } from './Bolus'
import { Flow } from './Flow'
import { Micro } from './Micro'
import { Sweep } from './Sweep'
import { Epiglottis, Jaw, Pulse, RouteLine, RouteWave, Waves } from './Motion'

export type EffectProps<S extends EffectSpec = EffectSpec> = { spec: S }

/**
 * effect `type` -> component. Register new reusable effects here.
 * Inside Nine workstreams register theirs in their own file (prefixes 'anatomy:', 'journey:',
 * 'gate:'), spread in below. Those files import only `type EffectProps` from here.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const EFFECTS: Record<string, ComponentType<EffectProps<any>>> = {
  bolus: Bolus,
  flow: Flow,
  waves: Waves,
  routeWave: RouteWave,
  pulse: Pulse,
  jaw: Jaw,
  epiglottis: Epiglottis,
  routeLine: RouteLine,
  micro: Micro,
  sweep: Sweep,
  ...ANATOMY_EFFECTS,
  ...JOURNEY_EFFECTS,
  ...GATE_EFFECTS,
}
