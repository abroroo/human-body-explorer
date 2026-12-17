import type { BabyPart, FoodId, QuestionId } from '../shared/types'
import { clampWeek } from '../shared/week'

/**
 * Ids of everything workstream C generates. Each id encodes every input of the pure function that
 * builds it, so the tour registry and the flow cache (both keyed by name) stay correct memos.
 */

/** Integer week a journey is built for: the scene's range, and the default week for a week that is not a number. */
export const journeyWeek = (week: number) => Math.round(clampWeek(week))

export const mealJourneyId = (foodId: FoodId, week: number) => `meal:${foodId}:w${journeyWeek(week)}`
export const questionJourneyId = (id: QuestionId, week: number) => `question:${id}:w${journeyWeek(week)}`

/** Where the last flow of a meal journey ends inside the baby: a part it is building, or the body as a whole. */
export type BabyTarget = BabyPart | 'body'

/** Named flows of the pregnancy route (docs/BUILD_PLAN.md 5.5). Week-dependent ones carry the week. */
export const FLOW = {
  /** aortic root -> aorta -> iliac -> uterine artery -> spiral arteries in the placental bed */
  uterine: (week: number) => `preg:uterine@w${journeyWeek(week)}`,
  /** inside the placenta -> umbilical vein in the cord -> umbilicus */
  cord: (week: number) => `preg:cord@w${journeyWeek(week)}`,
  /** umbilicus -> the part the baby is building (or the baby's body) */
  baby: (week: number, target: BabyTarget) => `preg:baby@w${journeyWeek(week)}:${target}`,
  /** lacteals -> intestinal lymph -> cisterna chyli -> thoracic duct -> left venous angle -> SVC -> right atrium */
  lymph: 'preg:lymph',
  /** gut veins -> portal vein -> liver sinusoids -> hepatic veins -> IVC -> right atrium (no colours of its own) */
  portal: 'journey:portal',
  /** hepatic veins -> IVC -> right heart -> lungs -> left heart -> descending aorta */
  heart: 'journey:heart',
  /** the same network entered at the right atrium (after the lymph flow has delivered there) */
  heartFromAtrium: 'journey:heart:ra',
} as const
