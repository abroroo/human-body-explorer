import type { SafetyContent } from '../shared/types'

/**
 * STUB (workstream E completes it with sources). Red flags always show the urgent message, never
 * an explanation scene (spec: Content and safety).
 */
export const SAFETY: SafetyContent = {
  urgentMessage: { en: 'Contact your midwife or doctor now.', ru: 'Свяжитесь с акушеркой или врачом прямо сейчас.' },
  redFlags: [
    { id: 'bleeding', label: { en: 'Bleeding', ru: 'Кровотечение' } },
    { id: 'severePain', label: { en: 'Severe pain', ru: 'Сильная боль' } },
    { id: 'reducedMovements', label: { en: 'Baby moving less', ru: 'Малыш шевелится меньше' } },
    { id: 'fever', label: { en: 'Fever', ru: 'Температура' } },
  ],
  disclaimer: { en: 'Simplified for learning. Not medical advice.', ru: 'Упрощено для обучения. Не медицинская консультация.' },
  sources: [],
}
