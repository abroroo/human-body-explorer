import type { SafetyContent } from '../shared/types'
import { SRC } from './sources'

/**
 * "Something feels wrong?": red flags always show the urgent message, never an explanation scene
 * (spec: Content and safety). The spec's four come first; the next four are the other signs the
 * NHS says need checking straight away. The message plus every label stays within one screen
 * (40 words).
 */
export const SAFETY: SafetyContent = {
  urgentMessage: {
    en: 'Contact your midwife or doctor now. In an emergency, call an ambulance.',
    ru: 'Свяжитесь с врачом или акушеркой прямо сейчас. В экстренной ситуации вызывайте скорую.',
  },
  redFlags: [
    { id: 'bleeding', label: { en: 'Vaginal bleeding', ru: 'Кровотечение из влагалища' } },
    { id: 'severePain', label: { en: 'Severe pain', ru: 'Сильная боль' } },
    { id: 'reducedMovements', label: { en: 'Baby moving less', ru: 'Малыш шевелится меньше' } },
    { id: 'fever', label: { en: 'Fever', ru: 'Высокая температура' } },
    { id: 'headacheVision', label: { en: 'Severe headache or vision changes', ru: 'Сильная головная боль или нарушения зрения' } },
    { id: 'suddenSwelling', label: { en: 'Sudden swelling', ru: 'Внезапные отёки' } },
    { id: 'fluidLeak', label: { en: 'Fluid leaking from the vagina', ru: 'Подтекание жидкости из влагалища' } },
    { id: 'suddenBreathless', label: { en: 'Sudden breathlessness', ru: 'Внезапная одышка' } },
  ],
  disclaimer: { en: 'Simplified for learning. Not medical advice.', ru: 'Упрощено для обучения. Не медицинская консультация.' },
  sources: [SRC.nhsGetHelp, SRC.nhsMovements, SRC.nhsBackPain],
}
