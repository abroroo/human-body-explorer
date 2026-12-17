/**
 * Workstream E's content, the only source of user-facing medical text. Import from here.
 * All of it is bilingual (EN + RU) and every Fact carries its sources.
 */
import type { WeekContent } from '../shared/types'
import { keyWeekFor } from '../shared/week'
import { WEEKS } from './weeks'

export { FOODS } from './foods'
export { GATE_FACTS } from './gate'
export { QUESTIONS } from './questions'
export { SAFETY } from './safety'
export { JOURNEY_STOPS } from './stops'
export { SCENE_FACT_IDS, SCENE_FACTS, type SceneFact, type SceneFactId } from './sceneFacts'
export { EARLY_PLACENTA_WEEK, journeyEnding, questionsForRegion, reviewItems, sceneFactAt, stopCaption, type ReviewItem } from './lookup'
export { WEEKS }

/** Content for any scene week (the key week whose band covers it). */
export const weekContent = (week: number): WeekContent => WEEKS[keyWeekFor(week)]
