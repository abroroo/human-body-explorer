import type { ComponentType } from 'react'
import { registerLabels } from '../micro/labels'
import type { EffectProps } from '../tours/effects'
import { JOURNEY_UI } from './i18n'
import { JourneyCue } from './JourneyCue'
import { JourneyFlow } from './JourneyFlow'
import { JourneyLoop } from './JourneyLoop'
import { JourneyVessels } from './JourneyVessels'
import { JourneyVillus } from './JourneyVillus'
import { LYMPH_COLOR, LYMPH_LABEL } from './look'

/**
 * Workstream C's tour effects, spread into tours/effects/index.ts. Types start with 'journey:'.
 * Specs: ./specs.ts. Components import only `type EffectProps` from tours/effects (the index would
 * be an import cycle).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const JOURNEY_EFFECTS: Record<string, ComponentType<EffectProps<any>>> = {
  'journey:cue': JourneyCue,
  'journey:flow': JourneyFlow,
  'journey:loop': JourneyLoop,
  'journey:vessels': JourneyVessels,
  'journey:villus': JourneyVillus,
}

registerLabels({ [LYMPH_LABEL]: { name: JOURNEY_UI.lymphRoute, color: LYMPH_COLOR } })
