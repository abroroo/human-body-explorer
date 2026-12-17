import { fx } from '../core/fx'
import { useApp } from '../core/store'
import type { Tour, TourStep } from './types'

/** Tours are pure data. To add one: create tours/data/NN-name.ts (picked up automatically). */
const modules = import.meta.glob<{ default: Tour }>('./data/*.ts', { eager: true })

export const TOURS: Tour[] = Object.keys(modules)
  .sort()
  .map((k) => modules[k].default)

export const TOUR_BY_ID: Record<string, Tour> = Object.fromEntries(TOURS.map((t) => [t.id, t]))

/**
 * Inside Nine: make a generated tour (meal journey, body question, placenta gate) playable with
 * useApp.startTour(id). It is not added to TOURS, so the legacy explorer's list is unchanged.
 * Registering an id again replaces the previous tour.
 */
export function registerTour(tour: Tour) {
  TOUR_BY_ID[tour.id] = tour
}

/** Drops a generated tour (exit it first if it is playing). File-based tours cannot be removed. */
export function unregisterTour(id: string) {
  if (!TOURS.some((t) => t.id === id)) delete TOUR_BY_ID[id]
}

/** The active tour has played its last step to the end (same rule as the legacy tour bar). */
export function isTourDone(): boolean {
  const { tour } = useApp.getState()
  const t = tour.id ? TOUR_BY_ID[tour.id] : null
  if (!t || tour.playing || tour.step !== t.steps.length - 1) return false
  return fx.clock.t >= t.steps[tour.step].duration - 0.01
}

export function activeStep(): TourStep | null {
  const { tour } = useApp.getState()
  if (!tour.id) return null
  return TOUR_BY_ID[tour.id]?.steps[tour.step] ?? null
}

export function useActiveStep(): TourStep | null {
  const id = useApp((s) => s.tour.id)
  const step = useApp((s) => s.tour.step)
  if (!id) return null
  return TOUR_BY_ID[id]?.steps[step] ?? null
}
