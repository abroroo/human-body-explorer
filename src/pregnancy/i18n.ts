import type { L10n } from '../core/types'
import type { PregnancyPartId } from '../shared/types'

/** Workstream B's strings (namespace "anatomy"): label names of the pregnancy parts. */
export const ANATOMY_UI: Record<PregnancyPartId, L10n> = {
  uterus: { en: 'Uterus', ru: 'Матка' },
  placenta: { en: 'Placenta', ru: 'Плацента' },
  cord: { en: 'Umbilical cord', ru: 'Пуповина' },
  fetus: { en: 'Baby', ru: 'Малыш' },
  uterineArteries: { en: 'Uterine arteries', ru: 'Маточные артерии' },
  diaphragm: { en: 'Diaphragm', ru: 'Диафрагма' },
  spine: { en: 'Spine', ru: 'Позвоночник' },
  pelvis: { en: 'Pelvis', ru: 'Таз' },
}
