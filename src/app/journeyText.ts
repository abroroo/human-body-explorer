/**
 * What the journey bar shows of a step (workstream A), from the step's own fields (`role`,
 * `glance`, `hold` on TourStep) and the playing state. A meal stop lasts about two seconds, too short for its
 * whole sentence: while it plays the bar shows the step's glance, or its title alone. Pausing, or a
 * tap on the text, shows the whole caption. A held step (the meal's ending, a question's when to
 * call) shows its whole caption at once and keeps it until the user moves on. Screen readers
 * always get the whole caption.
 */
import type { L10n } from '../core/types'
import type { EffectSpec, StepRole, TourStep } from '../tours/types'

export type JourneyText =
  /** while it plays: the step's glance line, or none (the title alone) */
  | { kind: 'glance'; glance: L10n | null }
  /** paused: the whole caption */
  | { kind: 'full'; caption: L10n }
  /** a held step, whole from its first frame until dismissed; `role` says what it is */
  | { kind: 'held'; caption: L10n; role: StepRole | undefined }

/**
 * Pure: what to show for the step at `stepIndex` of tour `j`. `playing` is false while paused and
 * while a stop the viewer went to plays (playback.ts). A body explorer tour's step (no role, no
 * glance) is long enough to read: always whole.
 */
export function journeyText(j: { steps: TourStep[] }, stepIndex: number, playing: boolean): JourneyText {
  const step: TourStep | undefined = j.steps[stepIndex] ?? j.steps[0]
  if (!step) return { kind: 'glance', glance: null }
  if (step.hold) return { kind: 'held', caption: step.caption, role: step.role }
  if (!playing || (!step.role && !step.glance)) return { kind: 'full', caption: step.caption }
  return { kind: 'glance', glance: step.glance ?? null }
}

/** A step that shows a microscopic close-up names its magnification (`mag` on any of its effects). */
export function stepMagnification(step: TourStep | undefined): string | null {
  if (!step?.micro) return null
  const fx = step.effects.find((e: EffectSpec) => typeof e.mag === 'string' && e.mag)
  return fx ? (fx.mag as string) : null
}
