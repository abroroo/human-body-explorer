import type { L10n } from '../core/types'

/**
 * Workstream C's UI strings (namespace "journey"): names and labels, never medical sentences
 * (those come from src/content, workstream E).
 */
export const JOURNEY_UI = {
  mealJourney: { en: 'Meal journey', ru: 'Путь еды' },
  /** label on the lymph vessels drawn in a meal journey (an anatomical name) */
  lymphRoute: { en: 'Lymph vessels', ru: 'Лимфатические сосуды' },
} satisfies Record<string, L10n>
