import type { L10n } from '../core/types'

/**
 * STUB. Workstream C's UI strings (namespace "journey"), e.g. legends. Medical sentences are not
 * UI strings: they come from src/content (workstream E).
 */
export const JOURNEY_UI = {
  mealJourney: { en: 'Meal journey', ru: 'Путь еды' },
} satisfies Record<string, L10n>
