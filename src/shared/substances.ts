/**
 * The particle vocabulary: one colour and one name per substance, used by meal journeys (C) and
 * the placenta gate (D) so the user sees the same colour everywhere. Owned by the lead; frozen
 * while workstreams run. Colours of glucose, amino acids, alcohol and oxygen match the existing
 * tours (tours/substances.ts, tours/data/02-absorption.ts). Caffeine does not: the portal tour's
 * orange-brown was too close to iron once both glow in the gate, so it is a cooler brown-grey here
 * (DECISIONS.md L-017). The six gate colours must stay apart (substances.test.ts).
 */
import type { L10n } from '../core/types'
import type { GateMechanism, GateSubstanceId, SubstanceId } from './types'

export interface SubstanceInfo {
  color: string
  name: L10n
  /**
   * How it leaves the gut: 'portal' = gut capillaries -> portal vein -> liver first;
   * 'lymph' = packed into chylomicrons -> lacteal -> lymph -> blood near the heart (skips the
   * portal vein); 'lungs' = not from food. Textbook physiology; E's sources may refine it.
   */
  absorbedVia: 'portal' | 'lymph' | 'lungs'
}

export const SUBSTANCE_INFO: Record<SubstanceId, SubstanceInfo> = {
  glucose: { color: '#ffd24a', absorbedVia: 'portal', name: { en: 'Glucose', ru: 'Глюкоза' } },
  aminoAcids: { color: '#c58cff', absorbedVia: 'portal', name: { en: 'Amino acids', ru: 'Аминокислоты' } },
  fats: { color: '#fff1c1', absorbedVia: 'lymph', name: { en: 'Fats', ru: 'Жиры' } },
  dha: { color: '#4fd1c5', absorbedVia: 'lymph', name: { en: 'DHA (omega-3)', ru: 'ДГК (омега-3)' } },
  iron: { color: '#ff8a3d', absorbedVia: 'portal', name: { en: 'Iron', ru: 'Железо' } },
  calcium: { color: '#eef2ff', absorbedVia: 'portal', name: { en: 'Calcium', ru: 'Кальций' } },
  folate: { color: '#7ddc6a', absorbedVia: 'portal', name: { en: 'Folate', ru: 'Фолаты' } },
  iodine: { color: '#8fa8ff', absorbedVia: 'portal', name: { en: 'Iodine', ru: 'Йод' } },
  choline: { color: '#ff9ec7', absorbedVia: 'portal', name: { en: 'Choline', ru: 'Холин' } },
  vitaminD: { color: '#ffb347', absorbedVia: 'lymph', name: { en: 'Vitamin D', ru: 'Витамин D' } },
  caffeine: { color: '#9c8c80', absorbedVia: 'portal', name: { en: 'Caffeine', ru: 'Кофеин' } },
  alcohol: { color: '#ff4f8b', absorbedVia: 'portal', name: { en: 'Alcohol', ru: 'Алкоголь' } },
  oxygen: { color: '#9fdcff', absorbedVia: 'lungs', name: { en: 'Oxygen', ru: 'Кислород' } },
}

/**
 * Gate behaviour per MVP substance, straight from the spec's placenta-gate table. The row records
 * how a substance crosses; the picture the gate draws may be narrower, in D's `GATE_TUNING`
 * (src/gate/behaviour.ts), to what E has sourced. Iron is one: it crosses actively, and is drawn as
 * carrier proteins passing it across, with no level bars (DECISIONS.md L-020).
 */
export const GATE_MECHANISM: Record<GateSubstanceId, GateMechanism> = {
  glucose: 'facilitated',
  aminoAcids: 'active',
  iron: 'active',
  dha: 'selective',
  caffeine: 'free',
  alcohol: 'free',
}
