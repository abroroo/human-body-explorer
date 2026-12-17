import { useApp } from './store'
import type { Lang, SystemId } from './types'

/** View state carried across a republish of the hosted page (claude.ai artifacts reload open pages). */
export interface HotState {
  lang?: Lang
  labels?: boolean
  systems?: Record<SystemId, boolean>
  selected?: string | null
  isolated?: string | null
  tour?: { id: string; step: number; speed: number } | null
}

interface HotApi {
  data?: HotState
  ready?: (cb: (d: HotState) => void) => void
  snapshot?: (fn: () => HotState) => void
}

const api = (): HotApi | undefined => (window as unknown as { claude?: { hot?: HotApi } }).claude?.hot

export const hot: { data: HotState } = { data: {} }

/** Calls start once any saved state is known; registers the snapshot getter. */
export function bootHot(start: () => void) {
  const h = api()
  h?.snapshot?.(() => {
    const s = useApp.getState()
    return {
      lang: s.lang,
      labels: s.labels,
      systems: s.systems,
      selected: s.selected,
      isolated: s.isolated,
      tour: s.tour.id ? { id: s.tour.id, step: s.tour.step, speed: s.tour.speed } : null,
    }
  })
  const go = (d?: HotState) => {
    hot.data = d && typeof d === 'object' ? d : {}
    start()
  }
  if (h?.ready) h.ready(go)
  else go(h?.data)
}
