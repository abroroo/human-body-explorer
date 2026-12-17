import { EARLY_PLACENTA_WEEK } from '../content'
import { SUBSTANCE_INFO, type SubstanceInfo } from '../shared/substances'
import type { BabyPart, Fact, SubstanceId } from '../shared/types'

/**
 * Pure routing rules of a meal journey: which road each substance takes out of the gut, and when
 * the early-pregnancy branch applies. Read from data (SUBSTANCE_INFO, E's content); nothing here
 * branches on a food or substance id. The caption and ending rules themselves are E's lookups
 * (stopCaption, journeyEnding): one source of truth.
 */

export type GutRoute = SubstanceInfo['absorbedVia']

export const routeOf = (s: SubstanceId): GutRoute => SUBSTANCE_INFO[s].absorbedVia

/** The substances of `subs` that leave the gut by `route`, in their original order. */
export const onRoute = (subs: readonly SubstanceId[], route: GutRoute) => subs.filter((s) => routeOf(s) === route)

export const colorOf = (s: SubstanceId) => SUBSTANCE_INFO[s].color
export const colorsOf = (subs: readonly SubstanceId[]) => subs.map(colorOf)

/**
 * Before E's EARLY_PLACENTA_WEEK the placenta's maternal blood supply is still being set up: E's
 * `early` captions apply, and the maternal stream into the placenta is drawn as a trickle. The
 * journey's week is an integer (journeyWeek), so week 11 is early and week 12 is not.
 */
export const isEarly = (week: number) => week < EARLY_PLACENTA_WEEK

/** How a meal journey ends (the shape of E's journeyEnding). */
export interface Ending {
  fact: Fact
  /** what the baby close-up looks at */
  babyPart: BabyPart
  /** the food's substance the ending names; absent for the fallback ending */
  substance?: SubstanceId
}
