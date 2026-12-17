import type { L10n } from '../core/types'

/**
 * Workstream D's UI strings (namespace "gate"). Controls, hints and part names only: every
 * sentence about how a substance crosses is content (GATE_FACTS, src/content/gate.ts, workstream E).
 */
export const GATE_UI = {
  title: { en: 'The placenta gate', ru: 'Плацента: что проходит к малышу' },
  summary: { en: 'What crosses to the baby', ru: 'Что проходит к малышу' },
  close: { en: 'Close', ru: 'Закрыть' },
  notToScale: { en: 'Magnified, not to scale', ru: 'Увеличено, не в масштабе' },
  instruction: { en: 'Drag one onto the villus', ru: 'Перетащите вещество на ворсинку' },
  letGo: { en: 'Let go over the villus', ru: 'Отпустите над ворсинкой' },
  tray: { en: 'Substances', ru: 'Вещества' },
  /** accessible description of each substance's send button (keyboard, screen readers) */
  sendHint: {
    en: 'Sends it to the villus, to see how it crosses.',
    ru: 'Отправляет его к ворсинке, чтобы увидеть, как оно проходит.',
  },
  mother: { en: 'Mother', ru: 'Мама' },
  baby: { en: 'Baby', ru: 'Малыш' },
  // part names for the scene's labels
  labelMaternal: { en: "Mother's blood", ru: 'Кровь мамы' },
  labelFetal: { en: "Baby's blood", ru: 'Кровь малыша' },
  labelLayer: { en: 'Cell layer', ru: 'Слой клеток' },
} satisfies Record<string, L10n>
