import { FOODS, JOURNEY_STOPS, QUESTIONS, weekContent } from '../content'
import { useApp } from '../core/store'
import { fillL10n } from '../shared/text'
import type { FoodId, Journey, QuestionId } from '../shared/types'
import { registerTour } from '../tours'

/**
 * STUB (workstream C replaces the bodies, keeps the signatures). Turns a food or a body question
 * plus a week into a Journey (a Tour with stop markers) for the existing tour engine.
 * The shell (A) only calls the start* functions; it never builds tours itself.
 */

/** Integer week a journey is built for. */
export const journeyWeek = (week: number) => Math.round(week)

export const mealJourneyId = (foodId: FoodId, week: number) => `meal:${foodId}:w${journeyWeek(week)}`
export const questionJourneyId = (id: QuestionId, week: number) => `question:${id}:w${journeyWeek(week)}`

/** A meal journey: plate to baby in 15 to 25 seconds (stub: one still step). */
export function buildMealJourney(foodId: FoodId, week: number): Journey {
  const food = FOODS[foodId]
  const w = journeyWeek(week)
  const ending = weekContent(w).fallbackEnding.text
  return {
    id: mealJourneyId(foodId, w),
    kind: 'meal',
    week: w,
    foodId,
    icon: food.emoji,
    title: food.name,
    summary: food.name,
    stops: [{ id: 'baby', step: 0 }],
    ending: { text: fillL10n(ending, { fromFood: food.fromFood }), babyPart: weekContent(w).babyPart },
    steps: [
      {
        title: JOURNEY_STOPS.baby.title,
        caption: fillL10n(ending, { fromFood: food.fromFood }),
        duration: 3,
        camera: { target: [0, -1.5, 0], dir: [0.15, 0.08, 1], distance: 8 },
        effects: [],
      },
    ],
  }
}

/** A body question: a ~15-second scene in 1 to 3 beats (stub: one still step). */
export function buildQuestionJourney(id: QuestionId, week: number): Journey {
  const q = QUESTIONS[id]
  const w = journeyWeek(week)
  return {
    id: questionJourneyId(id, w),
    kind: 'question',
    week: w,
    questionId: id,
    icon: '',
    title: q.label,
    summary: q.ask,
    stops: [],
    steps: q.beats.map((b) => ({
      title: q.label,
      caption: b.text,
      duration: 5,
      camera: { target: [0, -1, 0], dir: [0.15, 0.08, 1], distance: 9 },
      focus: b.targets,
      effects: [],
    })),
  }
}

/** Builds, registers and plays a meal journey; returns its tour id. */
export function startMealJourney(foodId: FoodId, week: number): string {
  const j = buildMealJourney(foodId, week)
  registerTour(j)
  useApp.getState().startTour(j.id)
  return j.id
}

/** Builds, registers and plays a body-question scene; returns its tour id. */
export function startBodyQuestion(id: QuestionId, week: number): string {
  const j = buildQuestionJourney(id, week)
  registerTour(j)
  useApp.getState().startTour(j.id)
  return j.id
}
