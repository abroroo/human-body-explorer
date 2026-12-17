import { create } from 'zustand'
import type { GateState, GateSubstanceId } from '../shared/types'

/**
 * STUB (workstream D owns it). The gate's one interaction state, shared by the DOM tray and the 3D
 * villus. Transitions (the only ones allowed):
 *   idle --pick(s)--> dragging(s)
 *   dragging --drop on villus--> crossing(s)      dragging --drop elsewhere / cancel--> idle
 *   crossing --pick(s2)--> dragging(s2)           any --reset (gate closed)--> idle
 * The pointer position while dragging is transient UI and is not part of this state.
 */
interface GateStore {
  state: GateState
  pick: (substance: GateSubstanceId) => void
  drop: (onVillus: boolean) => void
  reset: () => void
}

export const useGate = create<GateStore>((set, get) => ({
  state: { kind: 'idle' },
  pick: (substance) => set({ state: { kind: 'dragging', substance } }),
  drop: (onVillus) => {
    const s = get().state
    if (s.kind !== 'dragging') return
    set({ state: onVillus ? { kind: 'crossing', substance: s.substance } : { kind: 'idle' } })
  },
  reset: () => set({ state: { kind: 'idle' } }),
}))
