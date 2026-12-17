import type { BodyQuestion, QuestionId } from '../shared/types'
import { fact } from './claims'
import { SRC } from './sources'

/**
 * The five body questions: a ~15-second scene in up to three beats, each pointing at what the
 * scene shows. `whenToCall` is the one calm line on when to get help. A question's `sources` cover
 * its beats; `reviewNote` is present exactly when needsReview is true.
 */
export const QUESTIONS: Record<QuestionId, BodyQuestion> = {
  heartburn: {
    id: 'heartburn',
    region: 'chest',
    label: { en: 'Heartburn', ru: 'Изжога' },
    ask: { en: 'Why do I get heartburn?', ru: 'Почему меня мучает изжога?' },
    beats: [
      {
        text: {
          en: 'The muscle between your stomach and food pipe can relax in pregnancy, letting acid come back up. Hormone changes play a part too.',
          ru: 'Во время беременности мышца между желудком и пищеводом может расслабляться, и кислота поднимается вверх. Свою роль играют и гормональные изменения.',
        },
        targets: ['stomach', 'esophagus'],
      },
      {
        text: { en: 'As the baby grows, your womb also presses on your stomach.', ru: 'А растущий малыш вместе с маткой ещё и давит на желудок.' },
        targets: ['uterus', 'stomach'],
      },
      {
        text: {
          en: 'Small, frequent meals, sitting up straight and not eating within 3 hours of bed can help.',
          ru: 'Помогает есть понемногу, но чаще, сидеть прямо и не есть за 3 часа до сна.',
        },
        targets: ['stomach', 'esophagus'],
      },
    ],
    weeks: [12, 40],
    whenToCall: fact(
      'See your midwife or doctor if changes do not help, or if you have trouble swallowing, weight loss or stomach pain.',
      'Обратитесь к врачу или акушерке, если эти меры не помогают или появились трудности с глотанием, потеря веса или боль в животе.',
      [SRC.nhsHeartburn],
    ),
    sources: [SRC.nhsHeartburn],
    needsReview: false,
  },

  breathless: {
    id: 'breathless',
    region: 'chest',
    label: { en: 'Short of breath', ru: 'Одышка' },
    ask: { en: 'Why am I short of breath?', ru: 'Почему мне не хватает воздуха?' },
    beats: [
      {
        text: { en: 'Early on, pregnancy hormones can make you feel short of breath.', ru: 'В начале беременности одышку могут вызывать гормоны.' },
        targets: ['lungs'],
      },
      {
        text: {
          en: 'Later, your womb takes up so much room that your lungs have less space to expand.',
          ru: 'Позже матка занимает так много места, что лёгким не хватает простора, чтобы расправиться.',
        },
        targets: ['uterus', 'diaphragm', 'lungs'],
      },
      {
        text: {
          en: 'Sitting up straight, sleeping propped up and slowing down can help.',
          ru: 'Помогает сидеть прямо, спать на высокой подушке и двигаться не спеша.',
        },
        targets: ['lungs'],
      },
    ],
    whenToCall: fact(
      'Get help straight away if breathlessness comes on suddenly, or comes with chest pain or dizziness.',
      'Сразу обратитесь за помощью, если одышка появилась внезапно или вместе с болью в груди или головокружением.',
      [SRC.nhsGetHelp, SRC.mlpCommonSymptoms],
    ),
    sources: [SRC.mlpCommonSymptoms],
    needsReview: false,
  },

  backPain: {
    id: 'backPain',
    region: 'back',
    label: { en: 'Back pain', ru: 'Боль в спине' },
    ask: { en: 'Why does my back hurt?', ru: 'Почему болит спина?' },
    beats: [
      {
        text: { en: 'Your ligaments naturally soften and stretch to get ready for labour.', ru: 'Связки естественным образом размягчаются и растягиваются, готовясь к родам.' },
        targets: ['pelvis', 'spine'],
      },
      {
        text: { en: 'That puts strain on the joints of your lower back and pelvis.', ru: 'Из-за этого растёт нагрузка на суставы поясницы и таза.' },
        targets: ['spine', 'pelvis'],
      },
      {
        text: { en: 'The growing bump adds weight your back has to carry.', ru: 'А растущий живот добавляет вес, который приходится держать спине.' },
        targets: ['uterus', 'spine'],
      },
    ],
    whenToCall: fact(
      'Call your midwife or doctor urgently with fever, bleeding, pain when peeing, side pain under the ribs, or possible early labour. Numb legs, bottom or genitals: call an ambulance.',
      'Срочно свяжитесь с врачом или акушеркой при температуре, кровотечении, боли при мочеиспускании, боли в боку под рёбрами или признаках преждевременных родов. Онемели ноги, ягодицы или половые органы: вызывайте скорую.',
      [SRC.nhsBackPain],
    ),
    sources: [SRC.nhsBackPain, SRC.nhsWeek28],
    needsReview: false,
  },

  peeOften: {
    id: 'peeOften',
    region: 'bladder',
    label: { en: 'Peeing often', ru: 'Частые походы в туалет' },
    ask: { en: 'Why do I need to pee so often?', ru: 'Почему так часто хочется в туалет?' },
    beats: [
      {
        text: { en: 'Early on, your growing womb presses on your bladder.', ru: 'В начале беременности растущая матка давит на мочевой пузырь.' },
        targets: ['uterus', 'bladder'],
      },
      {
        text: { en: 'As the womb rises higher in your belly, the urge may ease for a while.', ru: 'Когда матка поднимается выше, позывы могут на время стать реже.' },
        targets: ['uterus', 'bladder'],
      },
      {
        text: {
          en: "Late in pregnancy, the baby's head presses on your bladder, so it holds less.",
          ru: 'В конце беременности головка малыша давит на мочевой пузырь, и он вмещает меньше.',
        },
        targets: ['fetus', 'bladder'],
      },
    ],
    whenToCall: fact(
      'If it hurts to pee or you see blood in your pee, contact your doctor within 24 hours: it may be an infection.',
      'Если больно мочиться или в моче есть кровь, обратитесь к врачу в течение суток: это может быть инфекция.',
      [SRC.nhsCommonProblems],
    ),
    sources: [SRC.nhsWeek8, SRC.nhsCommonProblems, SRC.mlpCommonSymptoms],
    needsReview: false,
  },

  kicks: {
    id: 'kicks',
    region: 'belly',
    label: { en: 'Kicks', ru: 'Шевеления' },
    ask: { en: 'When will I feel the baby move?', ru: 'Когда я почувствую шевеления малыша?' },
    beats: [
      {
        text: {
          en: 'Most people first feel movements between 16 and 24 weeks, like a gentle swirling or fluttering.',
          ru: 'Первые шевеления обычно ощущаются между 16-й и 24-й неделями, как лёгкое трепетание.',
        },
        targets: ['fetus', 'uterus'],
      },
      {
        text: {
          en: 'Later they feel like kicks and jerky movements. There is no set number: every baby is different.',
          ru: 'Позже это уже толчки и резкие движения. Нормы по количеству нет: каждый малыш шевелится по-своему.',
        },
        targets: ['fetus'],
      },
      {
        text: {
          en: 'Movements should not slow down near the end. You should feel them right up to birth.',
          ru: 'Ближе к родам шевеления не должны становиться реже: вы должны чувствовать их до самых родов.',
        },
        targets: ['fetus', 'uterus'],
      },
    ],
    weeks: [16, 40],
    whenToCall: fact(
      'Tell your midwife if you have felt no movements by 24 weeks. If movements slow, stop or change, call your midwife or maternity unit now, even at night.',
      'Если к 24-й неделе вы ещё не чувствовали шевелений, скажите акушерке или врачу. Если шевеления стали реже, пропали или изменились, сразу звоните в роддом или врачу, даже ночью.',
      [SRC.nhsMovements],
    ),
    sources: [SRC.nhsMovements, SRC.nhsWeek32, SRC.nhsWeek40],
    needsReview: true,
    reviewNote:
      'Regional difference: the NHS says there is no set number of movements and not to count kicks; some US guidance uses kick counting. ACOG\'s position was not checked (acog.org refused fetch).',
  },
}
