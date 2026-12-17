import type { JourneyStopId, StopContent } from '../shared/types'

/** STUB (workstream E replaces it). Title and one sentence per meal-journey stop. */
const stop = (id: JourneyStopId, en: string, ru: string): StopContent => ({
  id,
  title: { en, ru },
  caption: { text: { en: `[stub] ${en}: what happens here`, ru: `[stub] ${ru}: что здесь происходит` }, sources: [], needsReview: true },
})

export const JOURNEY_STOPS: Record<JourneyStopId, StopContent> = {
  mouth: stop('mouth', 'Mouth', 'Рот'),
  stomach: stop('stomach', 'Stomach', 'Желудок'),
  villi: stop('villi', 'Gut villi', 'Ворсинки кишки'),
  portal: stop('portal', 'Portal vein', 'Воротная вена'),
  liver: stop('liver', 'Liver', 'Печень'),
  heart: stop('heart', 'Heart', 'Сердце'),
  uterineArtery: stop('uterineArtery', 'Uterine artery', 'Маточная артерия'),
  placenta: stop('placenta', 'Placenta', 'Плацента'),
  cord: stop('cord', 'Umbilical cord', 'Пуповина'),
  baby: stop('baby', 'Baby', 'Малыш'),
}
