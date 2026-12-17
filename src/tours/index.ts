import { useApp } from '../core/store'
import type { Tour, TourStep } from './types'

/** Tours are pure data. To add one: create tours/data/NN-name.ts and list it here. */
const modules = import.meta.glob<{ default: Tour }>('./data/*.ts', { eager: true })

export const TOURS: Tour[] = Object.keys(modules)
  .sort()
  .map((k) => modules[k].default)

export const TOUR_BY_ID: Record<string, Tour> = Object.fromEntries(TOURS.map((t) => [t.id, t]))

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
