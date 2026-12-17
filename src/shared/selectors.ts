/**
 * Derived state. Everything here is a pure function of stored state (core/store.ts useApp,
 * shared/profile.ts useProfile, core/model.ts useModelProgress) and is never stored itself.
 * Owned by the lead; frozen while workstreams run.
 *
 * The get* functions are for useFrame and event handlers (no re-render); the use* hooks are for
 * React components.
 */
import { useModelProgress } from '../core/model'
import { useApp } from '../core/store'
import { TOUR_BY_ID } from '../tours'
import { useProfile } from './profile'
import { isJourney, type AppView, type Flow, type LoadStatus } from './types'
import { gestationalAge, parseIsoDate, sceneWeek, type GestationalAge } from './week'

// --- scene week ----------------------------------------------------------------------------------

let lastWeek: { scrub: number | null; due: string | null; today: string; value: number } | null = null

/** The week the 3D body shows (float). Cheap enough for every frame: memoized on its three inputs. */
export function getSceneWeek(): number {
  const { scrubWeek, today } = useApp.getState()
  const due = useProfile.getState().dueDate
  if (!lastWeek || lastWeek.scrub !== scrubWeek || lastWeek.due !== due || lastWeek.today !== today)
    lastWeek = { scrub: scrubWeek, due, today, value: sceneWeek(scrubWeek, due, today) }
  return lastWeek.value
}

export function useSceneWeek(): number {
  const scrub = useApp((s) => s.scrubWeek)
  const today = useApp((s) => s.today)
  const due = useProfile((s) => s.dueDate)
  return sceneWeek(scrub, due, today)
}

/** The user's own gestational age today; null for guests and before a week is set. */
export function userAge(dueDate: string | null, today: string): GestationalAge | null {
  const day = parseIsoDate(today)
  return dueDate && day ? gestationalAge(dueDate, day) : null
}

// --- what is on screen ---------------------------------------------------------------------------

/** Pure: the view for a flow state and the active tour id. */
export function appView(flow: Flow, tourId: string | null): AppView {
  if (!tourId) return { kind: 'flow', flow }
  const tour = TOUR_BY_ID[tourId]
  if (isJourney(tour)) return { kind: 'journey', journey: tour, flow }
  return { kind: 'legacyTour', tourId, flow }
}

export const getAppView = (): AppView => {
  const s = useApp.getState()
  return appView(s.flow, s.tour.id)
}

export function useAppView(): AppView {
  const flow = useApp((s) => s.flow)
  const tourId = useApp((s) => s.tour.id)
  return appView(flow, tourId)
}

// --- loading -------------------------------------------------------------------------------------

/** Pure: one status from the download progress and the "organs built" flag. */
export function loadStatus(p: { received: number; total: number; error: string | null }, ready: boolean): LoadStatus {
  if (p.error) return { kind: 'error', message: p.error }
  if (ready) return { kind: 'ready' }
  return { kind: 'loading', received: p.received, total: p.total }
}

export const getLoadStatus = (): LoadStatus => loadStatus(useModelProgress.getState(), useApp.getState().ready)

export function useLoadStatus(): LoadStatus {
  const received = useModelProgress((s) => s.received)
  const total = useModelProgress((s) => s.total)
  const error = useModelProgress((s) => s.error)
  const ready = useApp((s) => s.ready)
  return loadStatus({ received, total, error }, ready)
}
