/**
 * What the bar shows of a step (workstream A): always its whole caption, as the original explorer
 * did, whether it plays or not. A held step (the meal's ending, a question's when to call) says what
 * it is (`role`), so the bar can show "when to call" as such. Screen readers get the whole caption
 * too.
 */
import type { L10n } from '../core/types'
import type { EffectSpec, StepRole, TourStep } from '../tours/types'

export type JourneyText =
  /** the whole caption */
  | { kind: 'full'; caption: L10n }
  /** a held step, whole from its first frame until dismissed; `role` says what it is */
  | { kind: 'held'; caption: L10n; role: StepRole | undefined }

/** Pure: what to show for the step at `stepIndex` of tour `j`. */
export function journeyText(j: { steps: TourStep[] }, stepIndex: number): JourneyText | null {
  const step: TourStep | undefined = j.steps[stepIndex] ?? j.steps[0]
  if (!step) return null
  return step.hold ? { kind: 'held', caption: step.caption, role: step.role } : { kind: 'full', caption: step.caption }
}

/** A step that shows a microscopic close-up names its magnification (`mag` on any of its effects). */
export function stepMagnification(step: TourStep | undefined): string | null {
  if (!step?.micro) return null
  const fx = step.effects.find((e: EffectSpec) => typeof e.mag === 'string' && e.mag)
  return fx ? (fx.mag as string) : null
}
