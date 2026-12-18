import { GATE_MECHANISM, SUBSTANCE_INFO } from '../shared/substances'
import { GATE_SUBSTANCES, type GateMechanism, type GateSubstanceId, type SubstanceId } from '../shared/types'

/**
 * How each substance behaves at the placental villus, as data. The mechanism comes from the shared
 * contract (GATE_MECHANISM, the spec's placenta-gate table); this file turns each mechanism into
 * the parameters the particle simulation reads (gate/sim.ts). Adding a substance is one entry in
 * GATE_MECHANISM (lead) and, only if it needs it, one line of tuning below; no code path changes.
 *
 * Every visual here restates a row of the spec's table, or a substance's sourced caption, and
 * nothing more:
 *   facilitated  "a steady stream carried by transporters"     glucose
 *   active       "pumped uphill: the baby's level ends higher"  amino acids
 *   selective    "picked out by dedicated transporters"         DHA
 *   free         "crosses freely; the baby's level follows"     caffeine, alcohol
 * Iron's mechanism stays 'active' in the shared table (the spec's "actively taken, with the baby
 * given priority"), but GATE_TUNING draws it through carriers, one at a time, with no pump and no
 * level claim, as E's sourced caption says (carrier proteins in the placenta pass it to the baby).
 * The remaining mechanisms (oxygen, IgG, bacteria, listeria) are drawn too, so a later substance
 * needs no new code; they are not in the MVP gate.
 */
export interface Transport {
  /** where on the cell layer crossing happens */
  sites: 'anywhere' | 'transporters' | 'pumps' | 'dedicated'
  /** how many sites are drawn (0 with 'anywhere') */
  siteCount: number
  /** how a particle leaves the mother's blood: drifts to its site, or is plucked out of the passing stream */
  approach: 'drift' | 'pluck'
  /** how it gets through the layer */
  passage: 'carried' | 'pumped' | 'wander' | 'vesicle' | 'bounce'
  /** seconds between turns at one site: one particle per turn, or one batch per pump beat */
  cadence: number
  /** particles per turn (pump beats take several) */
  batch: number
  /** longest wait at a busy site before the mother's blood carries the particle on (s) */
  maxWait: number
  /** seconds to get through the layer */
  crossTime: number
  /** sideways wandering while crossing, as a share of the layer thickness */
  wander: number
  /** share of particles from the mother's side that turn back halfway through the layer */
  turnBack: number
  /**
   * share of particles on the baby's side that diffuse back out to the mother's side. Diffusion goes
   * both ways: 'free' and 'diffusion' use the same share as turnBack, so the net picture is "crosses
   * freely, the baby's level follows the mother's", never "the placenta filters some out".
   */
  backflow: number
  /** share of particles reaching the layer that get through */
  getsThrough: number
  /** pace on the baby's side relative to the baby's blood (1 = carried off with it) */
  fetalPace: number
  /** seconds a particle stays on the baby's side; 0 = until the blood carries it out of view */
  fetalStay: number
  /** particles per second brought in by the mother's blood while it crosses */
  supply: number
  /** relative particle size */
  size: number
  /**
   * Level glyph (mother vs baby), keyframes from 0 to 1 spread evenly over LEVEL_SPAN seconds.
   * Only where the spec's table speaks about levels; shapes, never measurements.
   */
  levels?: { mother: readonly number[]; baby: readonly number[] }
}

/** Seconds over which the level keyframes play after a drop. */
export const LEVEL_SPAN = 8

/** One parameter set per mechanism of the shared contract. */
export const MODES: Record<GateMechanism, Transport> = {
  facilitated: {
    sites: 'transporters', siteCount: 10, approach: 'drift', passage: 'carried',
    cadence: 0.85, batch: 1, maxWait: 2.6, crossTime: 0.55, wander: 0, turnBack: 0, backflow: 0, getsThrough: 1,
    fetalPace: 1, fetalStay: 0, supply: 7, size: 1,
  },
  active: {
    sites: 'pumps', siteCount: 4, approach: 'drift', passage: 'pumped',
    cadence: 1.35, batch: 3, maxWait: 2.8, crossTime: 0.24, wander: 0, turnBack: 0, backflow: 0, getsThrough: 1,
    fetalPace: 0.55, fetalStay: 0, supply: 5, size: 1,
    // "pumped uphill: the baby's level ends higher than the mother's"
    levels: { mother: [1, 0.92, 0.82, 0.74, 0.68], baby: [0, 0.38, 0.66, 0.84, 0.92] },
  },
  // each passing particle is caught or carried on: few queue, the picking-out shows
  selective: {
    sites: 'dedicated', siteCount: 3, approach: 'pluck', passage: 'carried',
    cadence: 0.36, batch: 1, maxWait: 1.1, crossTime: 0.6, wander: 0, turnBack: 0, backflow: 0, getsThrough: 1,
    fetalPace: 1, fetalStay: 0, supply: 5, size: 1.05,
  },
  diffusion: {
    sites: 'anywhere', siteCount: 0, approach: 'drift', passage: 'wander',
    cadence: 0, batch: 1, maxWait: 0, crossTime: 0.4, wander: 0.5, turnBack: 0.1, backflow: 0.1, getsThrough: 1,
    fetalPace: 1, fetalStay: 0, supply: 9, size: 0.8,
  },
  free: {
    sites: 'anywhere', siteCount: 0, approach: 'drift', passage: 'wander',
    cadence: 0, batch: 1, maxWait: 0, crossTime: 1.4, wander: 1, turnBack: 0.1, backflow: 0.1, getsThrough: 1,
    fetalPace: 1, fetalStay: 0, supply: 7, size: 0.9,
    // "crosses freely": the baby's level climbs to close to the mother's
    levels: { mother: [1, 1, 1, 1, 1], baby: [0, 0.5, 0.75, 0.86, 0.9] },
  },
  late: {
    sites: 'transporters', siteCount: 6, approach: 'drift', passage: 'vesicle',
    cadence: 2.4, batch: 1, maxWait: 3, crossTime: 2.2, wander: 0, turnBack: 0, backflow: 0, getsThrough: 1,
    fetalPace: 1, fetalStay: 0, supply: 2, size: 1.3,
  },
  blocked: {
    sites: 'anywhere', siteCount: 0, approach: 'drift', passage: 'bounce',
    cadence: 0, batch: 1, maxWait: 0, crossTime: 0.5, wander: 0, turnBack: 0, backflow: 0, getsThrough: 0,
    fetalPace: 1, fetalStay: 0, supply: 5, size: 1.6,
  },
  rare: {
    sites: 'anywhere', siteCount: 0, approach: 'drift', passage: 'bounce',
    cadence: 0, batch: 1, maxWait: 0, crossTime: 0.5, wander: 0, turnBack: 0, backflow: 0, getsThrough: 0.05,
    fetalPace: 1, fetalStay: 0, supply: 5, size: 1.3,
  },
}

/**
 * Per-substance differences inside one mechanism, each tied to its row of the spec's table or its
 * sourced caption. A Record, so a new gate substance does not compile until it is listed (an empty
 * entry is fine). Tuning may also change how a substance crosses when its content says something
 * narrower than its mechanism's picture (iron); that is still data, never a branch on an id.
 */
export const GATE_TUNING: Record<GateSubstanceId, Partial<Transport>> = {
  // "yes, easily: a steady stream"
  glucose: { supply: 8 },
  aminoAcids: {},
  // Iron's content (E, WHO Europe): carrier proteins in the placenta pass it to the baby. So it
  // crosses through its own carriers, one at a time, fewer and heavier than glucose: no pump, no
  // batch, no level bars and no pile-up on the baby's side (nothing sourced says its level ends higher)
  iron: {
    sites: 'transporters', siteCount: 6, passage: 'carried', batch: 1, cadence: 1.15, crossTime: 0.7,
    maxWait: 2.6, size: 1.25, supply: 3.4, levels: undefined, fetalPace: 1,
  },
  dha: {},
  // "crosses, then lingers: the baby's liver clears it very slowly"
  caffeine: { fetalPace: 0.12, fetalStay: 12 },
  // "the baby's level climbs close to the mother's"
  alcohol: {},
}

/**
 * Journey close-ups (gate:villus) also show substances outside the gate's six (folate, calcium,
 * fats, ...). The spec says nothing about their mechanism, so they cross evenly anywhere on the
 * layer: no transporters, no pumps, no levels, nothing that claims how.
 */
export const NEUTRAL: Transport = {
  sites: 'anywhere', siteCount: 0, approach: 'drift', passage: 'carried',
  cadence: 0, batch: 1, maxWait: 0, crossTime: 0.7, wander: 0, turnBack: 0, backflow: 0, getsThrough: 1,
  fetalPace: 1, fetalStay: 0, supply: 4, size: 1,
}

export interface Behaviour {
  substance: SubstanceId
  /** null for substances outside the gate's table (drawn with NEUTRAL) */
  mechanism: GateMechanism | null
  color: string
  transport: Transport
}

export const isGateSubstance = (id: SubstanceId): id is GateSubstanceId => (GATE_SUBSTANCES as readonly SubstanceId[]).includes(id)

/** The behaviour of any substance at the villus (pure; same input, same object). */
export function behaviourOf(substance: SubstanceId): Behaviour {
  const hit = memo.get(substance)
  if (hit) return hit
  const mechanism = isGateSubstance(substance) ? GATE_MECHANISM[substance] : null
  const transport = mechanism && isGateSubstance(substance) ? { ...MODES[mechanism], ...GATE_TUNING[substance] } : NEUTRAL
  const b: Behaviour = { substance, mechanism, color: SUBSTANCE_INFO[substance].color, transport }
  memo.set(substance, b)
  return b
}
const memo = new Map<SubstanceId, Behaviour>()

/** Smooth value of a keyframe list at time t (seconds since the drop), held at the last key. */
export function levelAt(keys: readonly number[], t: number, span = LEVEL_SPAN): number {
  if (keys.length === 0) return 0
  if (keys.length === 1 || t <= 0) return keys[0]
  const x = (Math.min(t, span) / span) * (keys.length - 1)
  const i = Math.min(keys.length - 2, Math.floor(x))
  const f = x - i
  const s = f * f * (3 - 2 * f)
  return keys[i] + (keys[i + 1] - keys[i]) * s
}
