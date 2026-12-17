import { FOODS, JOURNEY_STOPS, journeyEnding, QUESTIONS, stopCaption, stopGlance, weekContent } from '../content'
import { useApp } from '../core/store'
import { FOOD_IDS, QUESTION_IDS, type Fact, type FoodId, type Journey, type JourneyStopId, type L10n, type QuestionId } from '../shared/types'
import { WEEK_MAX, WEEK_MIN } from '../shared/week'
import { getSceneMode } from '../shared/selectors'
import { registerTour } from '../tours'
import { journeyWeek } from './ids'
import { composeMealJourney } from './meal'
import { composeQuestionJourney } from './question'
import type { Ending } from './routes'

/**
 * Workstream C's public surface. Turns a food or a body question plus a week into a Journey (a
 * Tour with stop markers) for the existing tour engine. The shell (A) only calls the start*
 * functions; it never builds tours itself. Builders are pure functions of their arguments and
 * E's content; the tour registry entry is a memo keyed by the id, which encodes them.
 */
export { journeyWeek, mealJourneyId, questionJourneyId } from './ids'
export { journeyStep, type JourneyStep } from './specs'

/** A content lookup that may throw or come back empty for an id it does not know. */
function safely<T>(lookup: () => T | undefined): T | undefined {
  try {
    return lookup() ?? undefined
  } catch {
    return undefined
  }
}

/** E's ending, or the week's fallback ending when the lookup has nothing for this food. */
function endingFor(foodId: FoodId, week: number): Ending {
  const found = safely(() => journeyEnding(foodId, week))
  if (found) return found
  const content = weekContent(week)
  return { fact: content.fallbackEnding, babyPart: content.babyPart }
}

const captionFor = (id: JourneyStopId, week: number): Fact | undefined => safely(() => stopCaption(id, week))
const glanceFor = (id: JourneyStopId, week: number): L10n | undefined => safely(() => stopGlance(id, week))

/** A meal journey: plate to baby in about 24 seconds (spec: 15 to 25). */
export function buildMealJourney(foodId: FoodId, week: number): Journey {
  const food = FOODS[foodId]
  if (!food) throw new Error(`Unknown food ${foodId}`)
  const w = journeyWeek(week)
  return composeMealJourney({ food, week: w, caption: captionFor, glance: glanceFor, ending: endingFor(foodId, w), stops: JOURNEY_STOPS })
}

/** A body question: one step per beat, each paced by its length, then when to call, held. */
export function buildQuestionJourney(id: QuestionId, week: number): Journey {
  const q = QUESTIONS[id]
  if (!q) throw new Error(`Unknown question ${id}`)
  return composeQuestionJourney(q, week)
}

/**
 * Rebuilds a generated journey from its tour id ('meal:<food>:w<week>', 'question:<id>:w<week>'),
 * e.g. after a reload. Ids are validated against the id lists and the week range before any
 * content lookup; anything else gives null.
 */
export function journeyFromId(tourId: string): Journey | null {
  const m = /^(meal|question):([A-Za-z]+):w(\d+)$/.exec(tourId)
  if (!m) return null
  const week = Number(m[3])
  if (week < WEEK_MIN || week > WEEK_MAX) return null
  if (m[1] === 'meal') return (FOOD_IDS as readonly string[]).includes(m[2]) ? buildMealJourney(m[2] as FoodId, week) : null
  return (QUESTION_IDS as readonly string[]).includes(m[2]) ? buildQuestionJourney(m[2] as QuestionId, week) : null
}

/**
 * Builds, registers and plays a meal journey; returns its tour id. While the user has paused week
 * content (`getSceneMode() === 'body'`) no pregnancy scene may play: nothing is built, registered or
 * started, and the result is null.
 */
export function startMealJourney(foodId: FoodId, week: number): string | null {
  if (getSceneMode() === 'body') return null
  const j = buildMealJourney(foodId, week)
  registerTour(j)
  useApp.getState().startTour(j.id)
  return j.id
}

/** Builds, registers and plays a body-question scene; returns its tour id. Null while week content is paused, as for meals. */
export function startBodyQuestion(id: QuestionId, week: number): string | null {
  if (getSceneMode() === 'body') return null
  const j = buildQuestionJourney(id, week)
  registerTour(j)
  useApp.getState().startTour(j.id)
  return j.id
}
