export type Lang = 'en' | 'ru'
export type L10n = { en: string; ru: string }
export type Vec3 = [number, number, number]

export type SystemId = 'digestive' | 'circulatory' | 'respiratory' | 'urinary' | 'helpers'

export const SYSTEM_IDS: SystemId[] = ['digestive', 'helpers', 'circulatory', 'respiratory', 'urinary']

export function tr(v: L10n | string | undefined, lang: Lang): string {
  if (v === undefined) return ''
  return typeof v === 'string' ? v : v[lang]
}
