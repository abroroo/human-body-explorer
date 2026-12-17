import { create } from 'zustand'
import { GATE_SUBSTANCES, type GateState, type GateSubstanceId } from '../shared/types'

/**
 * The placenta gate's one interaction state (docs/BUILD_PLAN.md 4.1 and 4.3), shared by the DOM
 * tray and the 3D villus. Workstream D is its only writer.
 *
 *   idle      --pick(s)----------> dragging(s)
 *   dragging  --drop on villus---> crossing(s)
 *   dragging  --drop elsewhere---> idle
 *   crossing  --pick(s2)---------> dragging(s2)
 *   any       --reset (closed)---> idle
 *
 * Everything else is rejected and leaves the state as it was: a second pick while one substance is
 * already held, a drop with nothing held, an id that is not one of the gate's substances.
 * The pointer position, the drop point and animation progress are transient UI: they live in the
 * components (and in gate/view.ts for the canvas), never here.
 */
export type GateEvent =
  | { type: 'pick'; substance: GateSubstanceId }
  | { type: 'drop'; onVillus: boolean }
  | { type: 'reset' }

export const GATE_IDLE: GateState = Object.freeze({ kind: 'idle' }) as GateState

const isGateSubstance = (id: unknown): id is GateSubstanceId => (GATE_SUBSTANCES as readonly unknown[]).includes(id)

/** Pure transition function. Returns the same object when the event is not allowed. */
export function gateTransition(state: GateState, event: GateEvent): GateState {
  switch (event.type) {
    case 'pick':
      if (state.kind === 'dragging' || !isGateSubstance(event.substance)) return state
      return { kind: 'dragging', substance: event.substance }
    case 'drop':
      if (state.kind !== 'dragging') return state
      return event.onVillus ? { kind: 'crossing', substance: state.substance } : GATE_IDLE
    case 'reset':
      return state.kind === 'idle' ? state : GATE_IDLE
  }
}

interface GateStore {
  state: GateState
  /** returns whether the pick was accepted */
  pick: (substance: GateSubstanceId) => boolean
  /** returns whether the drop was accepted */
  drop: (onVillus: boolean) => boolean
  reset: () => void
}

export const useGate = create<GateStore>((set, get) => {
  const apply = (event: GateEvent) => {
    const prev = get().state
    const next = gateTransition(prev, event)
    if (next === prev) return false
    set({ state: next })
    return true
  }
  return {
    state: GATE_IDLE,
    pick: (substance) => apply({ type: 'pick', substance }),
    drop: (onVillus) => apply({ type: 'drop', onVillus }),
    reset: () => {
      apply({ type: 'reset' })
    },
  }
})
