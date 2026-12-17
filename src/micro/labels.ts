import type { L10n } from '../core/types'

/**
 * Labels for parts of the microscopic scenes (anchors are registered by the scenes at run time).
 * Inside Nine adds its own through registerLabels(): pregnancy parts (ids = PregnancyPartId) and
 * placenta-gate parts (ids starting with 'gate').
 */
export const MICRO_LABELS: Record<string, { name: L10n; color: string }> = {
  mFolds: { name: { en: 'Circular folds', ru: 'Циркулярные складки' }, color: '#f2a7a2' },
  mVilliCoat: { name: { en: 'Villi (velvety lining)', ru: 'Ворсинки (бархатистая выстилка)' }, color: '#f4b8b2' },
  mVessels: { name: { en: 'Blood and lymph vessels', ru: 'Кровеносные и лимфатические сосуды' }, color: '#d8474a' },
  mMuscle: { name: { en: 'Two muscle layers', ru: 'Два мышечных слоя' }, color: '#c25a5e' },
  mVillus: { name: { en: 'Villus', ru: 'Ворсинка' }, color: '#f2a7a2' },
  mCrypt: { name: { en: 'Crypts: new cells are made here', ru: 'Крипты: здесь рождаются новые клетки' }, color: '#b46a8a' },
  mCells: { name: { en: 'One layer of cells (enterocytes)', ru: 'Один слой клеток (энтероциты)' }, color: '#f4c2b8' },
  mBrush: { name: { en: 'Microvilli (brush border)', ru: 'Микроворсинки (щёточная кайма)' }, color: '#ffe4dc' },
  mCapillaries: { name: { en: 'Blood capillaries', ru: 'Кровеносные капилляры' }, color: '#e0463f' },
  mLacteal: { name: { en: 'Lacteal (lymph vessel)', ru: 'Млечный (лимфатический) сосуд' }, color: '#f6efd6' },
  lCentral: { name: { en: 'Central vein: clean blood out', ru: 'Центральная вена: очищенная кровь' }, color: '#6d84d8' },
  lTriad: { name: { en: 'Portal triad: blood in, bile out', ru: 'Портальная триада: кровь входит, жёлчь выходит' }, color: '#a585d0' },
  lSinusoid: { name: { en: 'Sinusoid (leaky capillary)', ru: 'Синусоид (проницаемый капилляр)' }, color: '#d8505a' },
  lHepatocytes: { name: { en: 'Liver cells (hepatocytes)', ru: 'Клетки печени (гепатоциты)' }, color: '#e3a483' },
  lBile: { name: { en: 'Bile canaliculus', ru: 'Жёлчный каналец' }, color: '#8be07a' },
}

/** Adds label names for non-organ anchors (see micro/common.ts microAnchors). Later calls win. */
export function registerLabels(entries: Record<string, { name: L10n; color: string }>) {
  Object.assign(MICRO_LABELS, entries)
}
