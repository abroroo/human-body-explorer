import type { Fact, FoodComponent, KeyWeek, SourceRef, SubstanceId, WeekContent } from '../shared/types'

/**
 * Builders for content claims. A claim is checked (needsReview: false) when every cited page was
 * opened and supports it. Otherwise it carries `reviewNote`: one line telling the clinical
 * reviewer why it still needs a look (unopened source, simplification, regional difference).
 * needsReview is true exactly when a note is present (shared contract test).
 */
const review = (note: string | undefined) => (note === undefined ? { needsReview: false } : { needsReview: true, reviewNote: note })

/** One claim in both languages. Pass `reviewNote` when it is not fully checked against `sources`. */
export const fact = (en: string, ru: string, sources: SourceRef[], reviewNote?: string): Fact => ({
  text: { en, ru },
  sources,
  ...review(reviewNote),
})

/** What one serving of a food carries. */
export const component = (
  substance: SubstanceId,
  amount: number,
  unit: FoodComponent['unit'],
  source: SourceRef,
  reviewNote?: string,
): FoodComponent => ({ substance, amount, unit, source, ...review(reviewNote) })

/**
 * Typical size at a key week. `lengthSource` backs the length; `weightSource` the weight, or
 * `weightG` is null when no allowed source gives one. The NHS measures head to bottom up to week 16
 * and head to heel from week 20, so the measure follows the week.
 */
export const size = (
  week: KeyWeek,
  lengthCm: number,
  lengthSource: SourceRef,
  weight: { grams: number; source: SourceRef } | null,
  reviewNote?: string,
): WeekContent['size'] => ({
  lengthCm,
  weightG: weight ? weight.grams : null,
  measure: week < 20 ? 'crownRump' : 'crownHeel',
  source: lengthSource,
  sources: weight ? [lengthSource, weight.source] : [lengthSource],
  ...review(reviewNote),
})
