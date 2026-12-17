import type { L10n, SystemId, Vec3 } from '../core/types'

export interface CameraSpec {
  /** world point, or an organ id (camera frames the organ) */
  target: Vec3 | string
  /** direction from target toward the camera (normalised internally) */
  dir?: Vec3
  /** distance from target; default fits the organ */
  distance?: number
  /** follow a moving tracker published by an effect (e.g. 'bolus') */
  follow?: string
  /** camera transition smoothing (seconds), default 0.9 */
  smooth?: number
}

/** An effect is a small R3F component looked up by `type` (see tours/effects/index.ts). */
export interface EffectSpec {
  type: string
  [key: string]: unknown
}

export interface TourStep {
  title: L10n
  caption: L10n
  /** seconds at 1x speed */
  duration: number
  camera: CameraSpec
  /** systems shown during this step (default: all) */
  systems?: SystemId[]
  /** organs shown even if their system is hidden */
  show?: string[]
  hide?: string[]
  /** highlighted + labelled organs */
  focus?: string[]
  /** organ -> opacity, to see inside hollow organs */
  xray?: Record<string, number>
  /** opacity for visible organs that are neither focused nor x-rayed */
  ghost?: number
  /** body hull opacity multiplier */
  body?: number
  /** labels to show (default: focus) */
  labels?: string[]
  /** "real time" label shown in the timeline, e.g. "2–5 h" */
  clock?: L10n
  /** id of a microscopic scene to show instead of the body */
  micro?: string
  effects: EffectSpec[]

  // --- Inside Nine journeys (generated tours); the legacy tours leave these out --------------------
  /** what the caption is: a meal stop's sentence, the ending, a question's beat, or when to call */
  role?: StepRole
  /** the short line the journey bar shows while the journey plays (E's glance, filled); absent: the title alone */
  glance?: L10n
  /** present: show the caption in full as soon as the step starts and keep it until the user dismisses it */
  hold?: true
}

/** The kinds of journey caption (BUILD_PLAN 5.6, DECISIONS L-016). */
export type StepRole = 'stop' | 'ending' | 'beat' | 'whenToCall'

export interface TimelineStage {
  label: L10n
  time: L10n
  /** step indices that belong to this stage */
  steps: number[]
  color: string
}

export interface Tour {
  id: string
  title: L10n
  summary: L10n
  icon: string
  steps: TourStep[]
  timeline?: TimelineStage[]
  legend?: { color: string; label: L10n }[]
}
