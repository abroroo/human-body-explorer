/**
 * When a cue or a vibration is allowed to say something about the baby. Some feedback stands for a
 * developmental fact (a heartbeat); it may only play from the week that fact holds, and that week
 * comes from the sourced content (SCENE_FACTS in src/content, workstream E), never from a number
 * written here. Adding a gated cue is one entry in a table below.
 *
 * Also the pace rule: a heartbeat is an illustration, never something that could be read as
 * monitoring. It plays once per call, and never again within HEARTBEAT_MIN_GAP, so even a caller
 * that repeats it can only make a deliberately slow, clearly illustrative beat.
 *
 * Pure, except that the scene week is read from the stores when the caller does not pass one (the
 * same derivation as getSceneWeek(); nothing is stored).
 */
import { sceneFactAt, type SceneFactId } from '../content'
import { useApp } from '../core/store'
import { useProfile } from '../shared/profile'
import type { CueId, HapticId } from '../shared/types'
import { sceneWeek } from '../shared/week'

/** The fact each gated cue stands for; cues not listed play at any week. */
export const CUE_FACT: Partial<Record<CueId, SceneFactId>> = { heartbeat: 'heartbeatStarts' }

/** The fact each gated vibration stands for; patterns not listed play at any week. */
export const HAPTIC_FACT: Partial<Record<HapticId, SceneFactId>> = { heartbeat: 'heartbeatStarts' }

/** Seconds between two heartbeats, at the least: slow on purpose, an illustration of a beat. */
export const HEARTBEAT_MIN_GAP = 1.5

/** Seconds a cue must wait after itself (on top of the one-cue-per-action rule). */
export const CUE_MIN_GAP: Partial<Record<CueId, number>> = { heartbeat: HEARTBEAT_MIN_GAP }

/** Seconds a vibration must wait after itself. */
export const HAPTIC_MIN_GAP: Partial<Record<HapticId, number>> = { heartbeat: HEARTBEAT_MIN_GAP }

/**
 * The user's sound-and-vibration preference, once storage has been read. Until the profile is
 * hydrated its `feedback` is only the default (on), so a tap during the IndexedDB read could make
 * a sound for someone who turned it off: stay silent until then.
 */
export function feedbackOn(): boolean {
  const { hydrated, feedback } = useProfile.getState()
  return hydrated && feedback
}

/** The week the scene shows now (getSceneWeek's derivation, without importing the tour registry). */
export function currentSceneWeek(): number {
  const { scrubWeek, today } = useApp.getState()
  return sceneWeek(scrubWeek, useProfile.getState().dueDate, today)
}

/**
 * True when no fact gates it, or when the content says the fact holds at `week`. A missing fact,
 * a missing week or a failing lookup all mean false: when in doubt, the baby says nothing.
 */
export function factHolds(fact: SceneFactId | undefined, week: number | undefined): boolean {
  if (fact === undefined) return true
  if (typeof week !== 'number' || !Number.isFinite(week)) return false
  try {
    return sceneFactAt(fact, week) != null
  } catch {
    return false
  }
}

export const cueFitsWeek = (id: CueId, week: number = currentSceneWeek()) => factHolds(CUE_FACT[id], week)
export const hapticFitsWeek = (id: HapticId, week: number = currentSceneWeek()) => factHolds(HAPTIC_FACT[id], week)
