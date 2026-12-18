/**
 * The viewer's playback controls over the tour engine (core/store.ts `tour`): play and pause, the
 * speed, and going stop by stop. Every tour plays through here: the legacy tours, meal journeys,
 * body questions. No parallel clock: time is the engine's `fx.clock`, scaled by `tour.speed`.
 *
 * Nothing moves on by itself unless the user pressed play. A tour the user opens plays its first
 * stop and waits; a stop the user steps to (back, next, a stop in the list) plays once and then
 * waits at its end, until the user steps again or presses play, which goes on by itself from there. The only bookkeeping is which stop the user stepped to (module memory,
 * not app state), checked against the engine's step and epoch.
 */
import { fx } from '../core/fx'
import { useApp } from '../core/store'
import { isJourney } from '../shared/types'
import { TOUR_BY_ID } from '../tours'
import type { Tour } from '../tours/types'

/**
 * Speeds the viewer chooses, as the engine's factor. Today's pace (1) is the fastest; the default is
 * half of it, shown as "1x". The label is the factor relative to the default.
 */
export const SPEEDS = [0.25, 0.5, 0.75, 1] as const
export const DEFAULT_SPEED = 0.5
export const speedLabel = (speed: number) => `${+(speed / DEFAULT_SPEED).toFixed(2)}×`

/** Pure: the next speed in the cycle (an unknown speed starts over at the default). */
export function nextSpeed(speed: number): number {
  const i = SPEEDS.findIndex((s) => Math.abs(s - speed) < 1e-6)
  return i < 0 ? DEFAULT_SPEED : SPEEDS[(i + 1) % SPEEDS.length]
}

export function cycleSpeed() {
  const app = useApp.getState()
  app.setSpeed(nextSpeed(app.tour.speed))
}

/**
 * The stop the user stepped to: the tour, where it started (step and engine epoch) and its last
 * step. Valid only while the engine has done nothing but advance through that stop by itself
 * (each automatic advance adds one to both the step and the epoch); anything else ends it.
 */
let held: { id: string; step: number; epoch: number; last: number } | null = null

/** The current stop was chosen by the user: it waits at its end instead of moving on. */
export function isHeld(): boolean {
  const { tour } = useApp.getState()
  return !!held && tour.id === held.id && tour.step <= held.last && tour.step - held.step === tour.epoch - held.epoch
}

/** Go to the stop that starts at `step` (and ends with step `last`), play it once and wait at its end. */
export function stepTo(step: number, last = step) {
  const app = useApp.getState()
  const tour = app.tour.id ? TOUR_BY_ID[app.tour.id] : null
  if (!tour) return
  const n = tour.steps.length - 1
  const from = Math.max(0, Math.min(n, step))
  app.setStep(from)
  fx.clock.t = 0 // the engine resets it too, after React commits; no frame may see the old stop's time
  held = { id: tour.id, step: from, epoch: useApp.getState().tour.epoch, last: Math.max(from, Math.min(n, last)) }
  if (!useApp.getState().tour.playing) useApp.getState().setPlaying(true)
}

/** Pure: the last step of the stop that starts at `step` (a journey's stop spans its beats). */
export function stopEnd(tour: Tour, step: number): number {
  if (!isJourney(tour) || !tour.stops.length) return step
  const next = tour.stops.find((s) => s.step > step)
  return next ? next.step - 1 : tour.steps.length - 1
}

/**
 * A tour the user just opened plays its first stop and waits there: nothing moves on unless the
 * user presses play or chooses a stop.
 */
export function waitAfterFirstStop() {
  const { tour } = useApp.getState()
  const t = tour.id ? TOUR_BY_ID[tour.id] : null
  if (!t) return
  held = { id: t.id, step: tour.step, epoch: tour.epoch, last: stopEnd(t, tour.step) }
}

/** Back to playing on by itself (a replay, a new tour). */
export function release() {
  held = null
}

/** Play on by itself from here (from the end of a waiting stop, the next one starts). */
export function play() {
  held = null
  useApp.getState().setPlaying(true)
}

export function pause() {
  useApp.getState().setPlaying(false)
}

/**
 * Every frame, before the engine advances (Scene.tsx, a lower frame priority): a stop the user
 * stepped to stops at its end. `dt` is the frame time the engine is about to add.
 */
export function holdAtStopEnd(dt: number) {
  const s = useApp.getState()
  if (!s.tour.id || !s.tour.playing || !held || s.tour.step !== held.last || !isHeld()) return
  const step = TOUR_BY_ID[s.tour.id]?.steps[s.tour.step]
  if (!step) return
  if (fx.clock.t + Math.min(dt, 0.1) * s.tour.speed >= step.duration) {
    fx.clock.t = step.duration
    s.setPlaying(false)
  }
}
