import type { BabyPart, BodyQuestion, BodyRegion, Fact, FoodId, JourneyStopId, L10n, SourceRef, SubstanceId, WeekContent } from '../shared/types'
import { QUESTION_IDS } from '../shared/types'
import { DEFAULT_WEEK, keyWeekFor } from '../shared/week'
import { FOODS } from './foods'
import { GATE_FACTS } from './gate'
import { QUESTIONS } from './questions'
import { SCENE_FACTS, type SceneFact, type SceneFactId } from './sceneFacts'
import { JOURNEY_STOPS } from './stops'
import { WEEKS } from './weeks'

/**
 * Pure lookups over the content tables. No state: the same arguments always give the same answer.
 *
 * They never throw. Ids are typed, but a value can still arrive from outside the type system (an
 * old saved key, a deep link), so each lookup checks it:
 * - a week that is not a finite number (NaN, Infinity) counts as DEFAULT_WEEK, the week the scene
 *   shows before the user sets one; a finite week outside 4 to 40 uses the nearest key week;
 * - an unknown stop or scene-fact id gives `undefined` / `null` (nothing to show);
 * - an unknown food ends on the week's fallback ending, which holds for any food.
 */

/** Before this week a stop shows its `early` caption, if it has one (the placenta is still taking over). */
export const EARLY_PLACENTA_WEEK = 12

const has = <K extends PropertyKey>(table: Record<K, unknown>, id: PropertyKey): id is K => Object.hasOwn(table, id)

/** The week a lookup works with: DEFAULT_WEEK when `week` is not a finite number. */
const usableWeek = (week: number) => (Number.isFinite(week) ? week : DEFAULT_WEEK)

/** Content for any scene week (the key week whose band covers it). */
export const weekContent = (week: number): WeekContent => WEEKS[keyWeekFor(usableWeek(week))]

/**
 * The caption of a meal-journey stop at a week: the early variant before week 12, else the usual
 * one. Undefined for an unknown stop id.
 */
export function stopCaption(id: JourneyStopId, week: number): Fact | undefined {
  if (!has(JOURNEY_STOPS, id)) return undefined
  const stop = JOURNEY_STOPS[id]
  return usableWeek(week) < EARLY_PLACENTA_WEEK && stop.early ? stop.early : stop.caption
}

/**
 * The glance line of a stop while the journey plays: the glance of the same variant stopCaption
 * picks (the early one before week 12 where the stop has an early caption). Undefined for an
 * unknown stop id, or if that variant has no glance. May hold {fromFood}: fill it with fillL10n.
 */
export function stopGlance(id: JourneyStopId, week: number): L10n | undefined {
  if (!has(JOURNEY_STOPS, id)) return undefined
  const stop = JOURNEY_STOPS[id]
  return usableWeek(week) < EARLY_PLACENTA_WEEK && stop.early ? stop.earlyGlance : stop.glance
}

/**
 * How a meal journey ends at a week (BUILD_PLAN 5.6): the first substance of the food's journey,
 * in journey order, that this week's content puts to use; else the week's fallback ending on the
 * week's own baby part (also for an unknown food). The text still holds the {fromFood} token:
 * fill it with fillL10n.
 */
export function journeyEnding(foodId: FoodId, week: number): { fact: Fact; babyPart: BabyPart; substance?: SubstanceId } {
  const content = weekContent(week)
  const journey = has(FOODS, foodId) ? FOODS[foodId].journey : []
  for (const substance of journey) {
    const use = content.uses.find((u) => u.substance === substance)
    if (use) return { fact: use.fact, babyPart: use.part, substance }
  }
  return { fact: content.fallbackEnding, babyPart: content.babyPart }
}

/** The body questions asked from one region of the body, in QUESTION_IDS order (none for an unknown region). */
export const questionsForRegion = (region: BodyRegion): BodyQuestion[] =>
  QUESTION_IDS.map((id) => QUESTIONS[id]).filter((q) => q.region === region)

/**
 * A "beyond the spec" fact if the scene week has reached it, else null. Null for an unknown id,
 * and for a week-gated fact when the week is not a finite number.
 */
export function sceneFactAt(id: SceneFactId, week: number): SceneFact | null {
  if (!has(SCENE_FACTS, id)) return null
  const entry = SCENE_FACTS[id]
  if (entry.fromWeek === undefined) return entry
  return Number.isFinite(week) && week >= entry.fromWeek ? entry : null
}

/** One claim the clinical reviewer still has to look at. */
export interface ReviewItem {
  /** where it lives, e.g. 'foods.eggs.note' or 'weeks.8.uses.folate' */
  path: string
  /** the English text, or the amount for a food component */
  text: string
  /** why it needs review */
  note: string
  sources: SourceRef[]
}

type Claim = { needsReview: boolean; reviewNote?: string; sources?: SourceRef[]; source?: SourceRef }

/**
 * Every claim in the content, with its path. Facts are shared between weeks (for example the
 * generic iron use), so the same claim may appear under several paths.
 */
export function allClaims(): { path: string; claim: Claim; text: string }[] {
  const out: { path: string; claim: Claim; text: string }[] = []
  const add = (path: string, claim: Claim, text: string) => out.push({ path, claim, text })
  const addFact = (path: string, f: Fact | undefined) => f && add(path, f, f.text.en)

  for (const food of Object.values(FOODS)) {
    for (const c of food.components) add(`foods.${food.id}.components.${c.substance}`, c, `${c.amount} ${c.unit} ${c.substance} per ${food.serving.label.en}`)
    addFact(`foods.${food.id}.note`, food.note)
  }
  for (const w of Object.values(WEEKS)) {
    addFact(`weeks.${w.week}.baby`, w.baby)
    add(`weeks.${w.week}.size`, w.size, `${w.size.lengthCm} cm, ${w.size.weightG === null ? 'no weight' : `${w.size.weightG} g`}`)
    addFact(`weeks.${w.week}.body`, w.body)
    for (const u of w.uses) addFact(`weeks.${w.week}.uses.${u.substance}`, u.fact)
    addFact(`weeks.${w.week}.fallbackEnding`, w.fallbackEnding)
  }
  for (const q of Object.values(QUESTIONS)) {
    add(`questions.${q.id}`, q, q.beats.map((b) => b.text.en).join(' '))
    addFact(`questions.${q.id}.whenToCall`, q.whenToCall)
  }
  // A stop's glance is a shorter wording of its caption, not a claim of its own: it is reviewed with it.
  const withGlance = (f: Fact, glance: L10n | undefined) => (glance ? `${f.text.en} [glance: ${glance.en}]` : f.text.en)
  for (const s of Object.values(JOURNEY_STOPS)) {
    add(`stops.${s.id}.caption`, s.caption, withGlance(s.caption, s.glance))
    if (s.early) add(`stops.${s.id}.early`, s.early, withGlance(s.early, s.earlyGlance))
  }
  for (const g of Object.values(GATE_FACTS)) addFact(`gate.${g.substance}`, g.caption)
  for (const s of Object.values(SCENE_FACTS)) addFact(`sceneFacts.${s.id}`, s.fact)
  return out
}

/** The list for the clinical reviewer: every claim with needsReview, one entry per distinct claim. */
export function reviewItems(): ReviewItem[] {
  const seen = new Set<Claim>()
  const items: ReviewItem[] = []
  for (const { path, claim, text } of allClaims()) {
    if (!claim.needsReview || seen.has(claim)) continue
    seen.add(claim)
    items.push({ path, text, note: claim.reviewNote ?? '', sources: claim.sources ?? (claim.source ? [claim.source] : []) })
  }
  return items
}
