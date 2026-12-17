/**
 * What the journey bar shows of a step, derived from the playing state and the content
 * (workstream A). A stop of a meal journey lasts about two seconds: too short for its whole
 * sentence. While it plays, the bar shows the stop's title and, when the content has one, a
 * glanceable line; the whole sentence shows when the journey pauses (or the user taps it) and when
 * it ends, and screen readers always get the whole sentence.
 */
import * as content from '../content'
import type { L10n } from '../core/types'
import type { Journey, JourneyStopId } from '../shared/types'
import type { EffectSpec, TourStep } from '../tours/types'

type GlanceLookup = (id: JourneyStopId, week: number) => L10n | { text: L10n } | null | undefined

/**
 * E's glance line for a stop at a week (`stopGlance` in src/content), if E provides one; looked up
 * by name so the shell needs no change when it lands.
 */
const glanceLookup = (content as unknown as Record<string, unknown>).stopGlance as GlanceLookup | undefined

export function glanceFor(id: JourneyStopId, week: number): L10n | null {
  const g = glanceLookup?.(id, week)
  if (!g) return null
  return 'text' in g ? g.text : g
}

export type JourneyText =
  /** the stop's title and, if there is one, its glance line (a meal journey while it plays) */
  | { kind: 'glance'; glance: L10n | null }
  /** the whole sentence of the step (paused, a question's beat, or the ending) */
  | { kind: 'full'; caption: L10n }

/** Pure: what to show for the step at `stepIndex` of `j`. */
export function journeyText(j: Journey, stepIndex: number, playing: boolean, done: boolean): JourneyText {
  const step = j.steps[stepIndex] ?? j.steps[0]
  if (done || !playing || j.kind !== 'meal' || !j.stops.length) return { kind: 'full', caption: step.caption }
  let stop: JourneyStopId | null = null
  for (const s of j.stops) if (s.step <= stepIndex) stop = s.id
  return { kind: 'glance', glance: stop ? glanceFor(stop, j.week) : null }
}

/** A step that shows a microscopic close-up names its magnification (`mag` on any of its effects). */
export function stepMagnification(step: TourStep | undefined): string | null {
  if (!step?.micro) return null
  const fx = step.effects.find((e: EffectSpec) => typeof e.mag === 'string' && e.mag)
  return fx ? (fx.mag as string) : null
}
