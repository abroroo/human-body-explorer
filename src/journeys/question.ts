import type { Vec3 } from '../core/types'
import { pregnancyLayout } from '../pregnancy/layout'
import { wordCount } from '../shared/text'
import type { BodyQuestion, BodyRegion, Journey, SceneTargetId } from '../shared/types'
import type { EffectSpec, TourStep } from '../tours/types'
import { FLIGHT_SMOOTH, frameBox, targetBox, unionBoxes, type Box } from './framing'
import { journeyWeek, questionJourneyId } from './ids'
import { PREGNANCY_CONTEXT } from './look'
import { adaptEffect } from './specs'

/**
 * Body-question scenes on the same generator path as meal journeys: a question and a week in, a
 * Journey of one step per beat of E's question out (pure). Each beat frames its targets at that
 * week; how a target is shown (a see-through organ, a camera side) comes from TARGET_LOOKS, and
 * the motion that shows a region's mechanism from REGION_MOTION, never from the question's id.
 */

/** Length of a body-question scene at 1x (spec: a 15-second "why"). */
export const QUESTION_SECONDS = 15
const WORD_WEIGHT = 0.04
const DEFAULT_VIEW: Vec3 = [0.35, 0.12, 1]

interface TargetLook {
  /** camera side when this target leads a beat */
  view?: Vec3
  /** opacities that let the eye see the target or what is inside it */
  xray?: Record<string, number>
}

export const TARGET_LOOKS: Partial<Record<SceneTargetId, TargetLook>> = {
  fetus: { xray: { uterus: 0.2 } },
  uterus: { xray: { uterus: 0.35 } },
  stomach: { xray: { stomach: 0.55 } },
  esophagus: { xray: { esophagus: 0.6 } },
  heart: { xray: { heart: 0.6 } },
  lungs: { xray: { lungs: 0.3 } },
  bladder: { view: [0.9, 0.12, 0.6], xray: { bladder: 0.7 } },
  spine: { view: [1, 0.12, -0.2] },
}

/**
 * Motion that shows the mechanism of a region's questions, on a target a beat points at: the
 * baby moving for the belly (kicks), the stomach churning for the chest (heartburn). Keyed by
 * region, so the baby does not kick in a bladder beat that only shows where its head lies.
 * Loops stop under reduced motion.
 */
export const REGION_MOTION: Partial<Record<BodyRegion, Partial<Record<SceneTargetId, EffectSpec[]>>>> = {
  belly: { fetus: [{ type: 'anatomy:kick' }] },
  chest: { stomach: [{ type: 'waves', organ: 'stomach', count: 2, speed: 0.12, amp: 0.025, width: 0.05, u0: 0.3, u1: 1 }] },
}

/** the more see-through opacity wins, so a target inside another stays visible */
function mergeXray(looks: TargetLook[]) {
  const out: Record<string, number> = {}
  for (const l of looks) for (const [k, v] of Object.entries(l.xray ?? {})) out[k] = Math.min(out[k] ?? 1, v)
  return out
}

function beatStep(q: BodyQuestion, beat: BodyQuestion['beats'][number], week: number, duration: number): TourStep {
  const L = pregnancyLayout(week)
  const looks = beat.targets.map((t) => TARGET_LOOKS[t] ?? {})
  const view = looks.find((l) => l.view)?.view ?? DEFAULT_VIEW
  const boxes = beat.targets.map((t) => targetBox(t, L, week)).filter((b): b is Box => !!b)
  const camera = boxes.length ? frameBox(unionBoxes(boxes), view, 0.8) : { target: beat.targets[0], dir: view, smooth: FLIGHT_SMOOTH }
  const shown = new Set<string>(beat.targets)
  return {
    title: q.label,
    caption: beat.text,
    duration,
    camera,
    focus: [...beat.targets],
    labels: [...beat.targets],
    hide: [...PREGNANCY_CONTEXT, 'uterineArteries'].filter((p) => !shown.has(p)),
    xray: mergeXray(looks),
    // everything else recedes, so the targets carry the one idea of the beat
    ghost: 0.07,
    body: 0.35,
    effects: beat.targets.flatMap((t) => REGION_MOTION[q.region]?.[t] ?? []).map(adaptEffect),
  }
}

/** Pure: a body-question journey from E's question at a week. */
export function composeQuestionJourney(q: BodyQuestion, rawWeek: number): Journey {
  const week = journeyWeek(rawWeek)
  const weights = q.beats.map((b) => 1 + WORD_WEIGHT * wordCount(b.text.en))
  const total = weights.reduce((a, b) => a + b, 0)
  const steps = q.beats.map((b, i) => beatStep(q, b, week, Math.round(((QUESTION_SECONDS * weights[i]) / total) * 100) / 100))
  // rounding goes to the last beat, so the scene lasts exactly QUESTION_SECONDS
  const last = steps[steps.length - 1]
  last.duration = Math.round((last.duration + QUESTION_SECONDS - steps.reduce((a, s) => a + s.duration, 0)) * 100) / 100
  return {
    id: questionJourneyId(q.id, week),
    kind: 'question',
    week,
    questionId: q.id,
    icon: '',
    title: q.label,
    summary: q.ask,
    stops: [],
    steps,
  }
}
