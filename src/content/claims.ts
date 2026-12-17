import type { Fact, FoodComponent, KeyWeek, SourceRef, SubstanceId, WeekContent } from '../shared/types'

/**
 * Builders for content claims. A claim is checked (needsReview: false) when every cited page was
 * opened and supports it. Otherwise it carries `reviewNote`: one line telling the clinical
 * reviewer why it still needs a look (unopened source, simplification, regional difference).
 *
 * `reviewNote` is an E-local extension of the shared types (requested for src/shared/types.ts in
 * the pull request): consumers that only know Fact ignore it; content.test.ts and reviewItems()
 * read it. needsReview is true exactly when a note is present.
 */
export interface ReviewNoted {
  reviewNote?: string
}

export type ContentFact = Fact & ReviewNoted
export type ContentComponent = FoodComponent & ReviewNoted
export type ContentSize = WeekContent['size'] & ReviewNoted

const review = (note: string | undefined) => (note === undefined ? { needsReview: false } : { needsReview: true, reviewNote: note })

/** One claim in both languages. Pass `reviewNote` when it is not fully checked against `sources`. */
export const fact = (en: string, ru: string, sources: SourceRef[], reviewNote?: string): ContentFact => ({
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
): ContentComponent => ({ substance, amount, unit, source, ...review(reviewNote) })

/** Typical size at a key week. `weightG: 0` means no allowed source gives a weight (see reviewNote). */
export const size = (
  week: KeyWeek,
  lengthCm: number,
  weightG: number,
  source: SourceRef,
  reviewNote?: string,
): ContentSize => ({ lengthCm, weightG, measure: week < 20 ? 'crownRump' : 'crownHeel', source, ...review(reviewNote) })
