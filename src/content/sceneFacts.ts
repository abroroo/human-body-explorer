import type { Fact } from '../shared/types'
import { fact } from './claims'
import { SRC } from './sources'

/**
 * Medical facts behind the "Beyond the spec" ideas (docs/BUILD_PLAN.md section 8): the villi
 * look-alike, the first heartbeat, the baby reacting to sound, the rising blood volume and the
 * head-down position near term. A scene reads the sentence and, where it is gated by week or
 * animates a number, the data next to it. Adding an idea means adding an id and an entry.
 */
export const SCENE_FACT_IDS = ['villiAlike', 'heartbeatStarts', 'hearsSound', 'startlesAtSound', 'bloodVolumeRises', 'headDown'] as const
export type SceneFactId = (typeof SCENE_FACT_IDS)[number]

export interface SceneFact {
  id: SceneFactId
  /** the sentence a scene may show */
  fact: Fact
  /** first gestational week at which the scene may show it */
  fromWeek?: number
  /** a quantity the scene animates */
  amount?: { min: number; max: number; unit: 'percent' }
}

export const SCENE_FACTS: Record<SceneFactId, SceneFact> = {
  villiAlike: {
    id: 'villiAlike',
    fact: fact(
      'In your gut, tiny villi pass nutrients into your blood. In the placenta, similar villi pass them to the baby, and the two bloods never mix.',
      'В кишечнике крошечные ворсинки передают питательные вещества в кровь. В плаценте похожие ворсинки передают их малышу, а ваша кровь и кровь малыша не смешиваются.',
      [SRC.mlpCeliac, SRC.niddkDigestion, SRC.nhsWeek14],
      'Gut villi and "bloods never mix" are checked. That placental villi look alike is textbook anatomy and the spec\'s framing; the NHS calls them "little branches".',
    ),
  },
  heartbeatStarts: {
    id: 'heartbeatStarts',
    fromWeek: 6,
    fact: fact(
      "By weeks 6 to 7, the baby's heart is beating in a regular rhythm.",
      'К 6–7-й неделе сердце малыша уже бьётся в ровном ритме.',
      [SRC.mlpFetalDevelopment, SRC.nhsWeek6],
    ),
  },
  hearsSound: {
    id: 'hearsSound',
    fromWeek: 19,
    fact: fact('From around weeks 19 to 21, the baby can hear.', 'Примерно с 19–21-й недели малыш может слышать.', [SRC.mlpFetalDevelopment]),
  },
  startlesAtSound: {
    id: 'startlesAtSound',
    fromWeek: 26,
    fact: fact(
      'From around week 26, the baby may startle at loud noises.',
      'Примерно с 26-й недели малыш может вздрагивать от громких звуков.',
      [SRC.mlpFetalDevelopment],
    ),
  },
  bloodVolumeRises: {
    id: 'bloodVolumeRises',
    amount: { min: 40, max: 50, unit: 'percent' },
    fact: fact(
      'In pregnancy your blood volume rises by about 40 to 50 percent, so your heart works harder.',
      'За беременность объём крови вырастает примерно на 40–50 %, поэтому сердцу приходится работать больше.',
      [SRC.nhlbiPregnancy],
      'The 40 to 50 percent figure is from the product spec and peer-reviewed reviews seen in search excerpts; the NHLBI page refused fetch (403) and its excerpt confirms only that the heart works harder.',
    ),
  },
  headDown: {
    id: 'headDown',
    fromWeek: 32,
    fact: fact(
      'Most babies are head down by now, ready for birth. If not by about 36 weeks, your midwife or doctor may offer ways to help.',
      'Большинство малышей к этому времени лежат головкой вниз. Если к 36-й неделе этого нет, врач может предложить способы помочь малышу повернуться.',
      [SRC.nhsWeek32],
    ),
  },
}
