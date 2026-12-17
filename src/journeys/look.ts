import type { Vec3 } from '../core/types'
import { COLOR } from '../design/tokens'
import { add, VILLUS_AT } from '../micro/places'
import type { PregnancyPartId } from '../shared/types'

/**
 * The visual vocabulary of journeys, shared by every step so colour and framing mean the same
 * thing throughout (craft bar: colour encodes meaning consistently).
 */

/** maternal blood (the same tokens as the circulation tour) */
export const BLOOD_RICH = COLOR.bloodRich

/** lymph: the colour of the lacteal in the gut-villus close-up (micro/Villus.tsx), so the road reads as one */
export const LYMPH_COLOR = '#f6efd6'
/** label id on the drawn lymph vessels (registered in effects.ts) */
export const LYMPH_LABEL = 'journeyLymph'
/** where that label sits: on the thoracic duct, beside the heart */
export const LYMPH_LABEL_AT: Vec3 = [-0.02, 0.4, -0.42]

/**
 * The gut villus and the placental villus are framed alike (BUILD_PLAN 8, the spec's surprise):
 * the same direction and distance, aimed at the centre of each villus. Agreed with D:
 * placentaVillusAt(week) is the centre of a villus about 1.6 units tall along +Y.
 */
export const VILLUS_CENTRE: Vec3 = add(VILLUS_AT, [0, 0.78, 0])
/** distance fitted for the 390 x 844 portrait reference with the journey bar below (tour 2 used 3.3 on desktop) */
export const VILLUS_VIEW: { dir: Vec3; distance: number } = { dir: [0.2, 0.15, 1], distance: 4.2 }
export const VILLUS_MAG = '×300'

/**
 * Pregnancy parts that add nothing to a step in the mother's gut, chest or vessels; they stay
 * hidden there so one idea holds the screen.
 */
export const PREGNANCY_CONTEXT: PregnancyPartId[] = ['diaphragm', 'spine', 'pelvis']
/** In the gut and chest steps the uterus stays as a faint ghost (it explains why organs moved); the rest of the pregnancy waits. */
export const AWAY_FROM_BABY: { hide: PregnancyPartId[]; xray: Partial<Record<PregnancyPartId, number>> } = {
  hide: ['fetus', 'placenta', 'cord', 'uterineArteries', ...PREGNANCY_CONTEXT],
  xray: { uterus: 0.08 },
}
