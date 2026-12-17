import type { BabyPart, Fact, KeyWeek, WeekContent } from '../shared/types'

/**
 * STUB (workstream E replaces it). Content for the eight key weeks. Each key week covers a band
 * of weeks (shared/week.ts keyWeekFor), so its text must hold across the whole band.
 */
const stub = (en: string): Fact => ({ text: { en: `[stub] ${en}`, ru: `[stub] ${en}` }, sources: [], needsReview: true })

const week = (w: KeyWeek, babyPart: BabyPart): WeekContent => ({
  week: w,
  baby: stub(`what the baby builds around week ${w}`),
  babyPart,
  size: { lengthCm: 0, weightG: 0, measure: w < 20 ? 'crownRump' : 'crownHeel', source: { org: 'other', title: '[stub]', url: '' }, needsReview: true },
  body: stub(`one change in your body around week ${w}`),
  uses: [],
  fallbackEnding: stub('what this meal brings to the baby {fromFood}'),
})

export const WEEKS: Record<KeyWeek, WeekContent> = {
  8: week(8, 'heart'),
  12: week(12, 'bones'),
  16: week(16, 'muscles'),
  20: week(20, 'brain'),
  24: week(24, 'lungs'),
  28: week(28, 'eyes'),
  32: week(32, 'bones'),
  40: week(40, 'fat'),
}
