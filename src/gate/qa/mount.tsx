import { useApp } from '../../core/store'
import { startMealJourney } from '../../journeys'
import { useProfile } from '../../shared/profile'
import { isJourney, type FoodId } from '../../shared/types'
import { TOUR_BY_ID } from '../../tours'
import { openPlacentaGate, type GateOpenResult } from '../index'
import { useGate } from '../store'
import { gateView } from '../view'

/**
 * QA harness, development only (nothing in the app imports it, so it never ships). The shell (A)
 * mounts the gate's overlay itself; this only gives the QA scripts handles on the same module
 * instances as the app (dev-server URLs can carry HMR timestamps) and opens the gate the way the
 * app does, optionally at a given week. Used by src/gate/qa/shoot.mjs:
 *   page.evaluate(() => import('/src/gate/qa/mount.tsx').then(m => m.mountGateForQa({ week: 8 })))
 */
export function mountGateForQa(opts: { week?: number } = {}): GateOpenResult {
  // the shell hydrates the profile at boot; feedback stays silent until it has
  if (!useProfile.getState().hydrated) useProfile.getState().hydrate(null)
  Object.assign(window, { __gate: { store: useGate, view: gateView, mealStop: playMealStop } })
  if (opts.week) useApp.getState().setScrubWeek(opts.week)
  return openPlacentaGate()
}

/** Plays workstream C's real meal journey for `foodId` at `week` from its placenta stop. */
export function playMealStop(foodId: FoodId, week: number): boolean {
  useApp.getState().exitTour()
  useApp.getState().setScrubWeek(week)
  const id = startMealJourney(foodId, week)
  const j = id ? TOUR_BY_ID[id] : null
  const stop = isJourney(j) ? j.stops.find((s) => s.id === 'placenta') : undefined
  if (!stop) return false
  useApp.getState().setStep(stop.step)
  return true
}
