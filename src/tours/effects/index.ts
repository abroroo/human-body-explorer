import type { ComponentType } from 'react'
import type { EffectSpec } from '../types'
import { Bolus } from './Bolus'
import { Flow } from './Flow'
import { Micro } from './Micro'
import { Sweep } from './Sweep'
import { Epiglottis, Jaw, Pulse, RouteLine, RouteWave, Waves } from './Motion'

export type EffectProps<S extends EffectSpec = EffectSpec> = { spec: S }

/** effect `type` -> component. Register new reusable effects here. */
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
}
