import type { BodyQuestion, BodyRegion, QuestionId, SceneTargetId } from '../shared/types'

/** STUB (workstream E replaces it). The five MVP body questions. */
const q = (id: QuestionId, region: BodyRegion, en: string, ru: string, targets: SceneTargetId[]): BodyQuestion => ({
  id,
  region,
  label: { en, ru },
  ask: { en: `[stub] Why: ${en}?`, ru: `[stub] Почему: ${ru}?` },
  beats: [{ text: { en: `[stub] the why of ${en}`, ru: `[stub] ${ru}` }, targets }],
  sources: [],
  needsReview: true,
})

export const QUESTIONS: Record<QuestionId, BodyQuestion> = {
  heartburn: q('heartburn', 'chest', 'Heartburn', 'Изжога', ['stomach', 'esophagus', 'uterus']),
  breathless: q('breathless', 'chest', 'Short of breath', 'Одышка', ['lungs', 'diaphragm', 'uterus']),
  backPain: q('backPain', 'back', 'Back pain', 'Боль в спине', ['spine', 'pelvis', 'uterus']),
  peeOften: q('peeOften', 'bladder', 'Peeing often', 'Частое мочеиспускание', ['bladder', 'uterus']),
  kicks: q('kicks', 'belly', 'Kicks', 'Толчки', ['fetus', 'uterus']),
}
