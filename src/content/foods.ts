import type { Food, FoodId } from '../shared/types'
import { component, fact } from './claims'
import { SRC } from './sources'

/**
 * The 12 foods: what one serving carries and which substances its meal journey shows.
 *
 * Amounts come from the food tables of the NIH ODS fact sheets. Those pages refuse automated
 * fetching, so each amount was matched against a search excerpt of the exact table row and stays
 * needsReview until someone reads the row on the page. A food only lists amounts that an allowed
 * source gives for that serving; `journey` may show a substance without an amount (oats, bread)
 * when MedlinePlus or the NHS names the food as a source of it.
 *
 * `serving.grams` converts the household measure of the cited table (cup, ounce, slice) to grams
 * with standard food weights; it is a portion size, not a medical claim, and is approximate.
 */

const odsRow = (row: string) =>
  `ODS page refused automated fetch (403); amount matches the table row "${row}" in a search excerpt of this page.`

export const FOODS: Record<FoodId, Food> = {
  eggs: {
    id: 'eggs',
    emoji: '🥚',
    name: { en: 'Eggs', ru: 'Яйца' },
    fromFood: { en: 'from these eggs', ru: 'из этих яиц' },
    serving: { grams: 50, label: { en: '1 large egg, hard-boiled', ru: '1 крупное яйцо вкрутую' } },
    components: [
      component('choline', 147, 'mg', SRC.odsCholine, odsRow('Egg, hard boiled, 1 large egg: 147 mg')),
      component('iodine', 31, 'mcg', SRC.odsIodine, odsRow('Egg, hard boiled, 1 large: 31 mcg')),
      component('folate', 22, 'mcg', SRC.odsFolate, odsRow('Egg, whole, hard-boiled, 1 large: 22 mcg DFE')),
    ],
    journey: ['choline', 'aminoAcids'],
    note: fact(
      'Cook eggs until the white and yolk are firm. UK advice also allows runny eggs with the British Lion stamp.',
      'Готовьте яйца, пока белок и желток не станут плотными. В Великобритании разрешены и яйца всмятку с маркировкой British Lion.',
      [SRC.nhsFoodsToAvoid],
      'Regional difference: the NHS allows raw or runny British Lion eggs; US advice is to cook eggs until firm (not opened: acog.org refuses automated fetch).',
    ),
  },

  lentils: {
    id: 'lentils',
    emoji: '🫘',
    name: { en: 'Lentils', ru: 'Чечевица' },
    fromFood: { en: 'from these lentils', ru: 'из этой чечевицы' },
    serving: { grams: 99, label: { en: 'Half a cup, boiled', ru: 'Полстакана варёной чечевицы' } },
    components: [component('iron', 3, 'mg', SRC.odsIron, odsRow('Lentils, boiled and drained, ½ cup: 3 mg'))],
    journey: ['iron', 'folate'],
    note: fact(
      'Iron from plants is harder to absorb. Vitamin C helps, so add a squeeze of lemon or some tomatoes.',
      'Железо из растений усваивается хуже. Помогает витамин C: добавьте немного лимонного сока или помидоры.',
      [SRC.mlpIron],
    ),
  },

  salmon: {
    id: 'salmon',
    emoji: '🐟',
    name: { en: 'Salmon', ru: 'Лосось' },
    fromFood: { en: 'from this salmon', ru: 'из этого лосося' },
    serving: { grams: 85, label: { en: '85 g (3 oz), cooked', ru: '85 г готового лосося' } },
    components: [
      component(
        'dha',
        1.24,
        'g',
        SRC.odsOmega3,
        `${odsRow('Salmon, Atlantic, farmed, cooked, 3 ounces: DHA 1.24 g')} The same page notes farmed salmon DHA fell between 2006 and 2015.`,
      ),
    ],
    journey: ['dha', 'aminoAcids'],
    note: fact(
      'Eat salmon cooked, not raw or cold-smoked, which can carry listeria. Fish about twice a week is good in pregnancy, and salmon counts.',
      'Ешьте лосося приготовленным, а не сырым или холодного копчения: в них могут быть листерии. Во время беременности полезно есть рыбу примерно дважды в неделю, и лосось для этого подходит.',
      [SRC.nhsFoodsToAvoid, SRC.nhsHealthyDiet, SRC.nhsFish, SRC.acogHealthyEating],
      'Worded to hold in both regions: the NHS advises 2 portions of fish a week (1 oily, no more than 2 oily); ACOG says "two or three servings of fish or shellfish per week" and "A serving of fish is 4 ounces" (FAQ confirmed by the independent reviewer on 2026-12-17, not opened by the author). Portion sizes differ (NHS 140 g, ACOG 4 oz) and are not stated.',
    ),
  },

  yogurt: {
    id: 'yogurt',
    emoji: '🥣',
    name: { en: 'Yogurt', ru: 'Йогурт' },
    fromFood: { en: 'from this yogurt', ru: 'из этого йогурта' },
    serving: { grams: 227, label: { en: '1 cup (8 oz), plain low-fat', ru: 'Стакан (227 г) натурального нежирного йогурта' } },
    components: [component('calcium', 415, 'mg', SRC.odsCalcium, odsRow('Yogurt, plain, low fat, 8 ounces: 415 mg'))],
    journey: ['calcium', 'aminoAcids'],
    note: fact('Yogurt made from pasteurised milk is fine to eat.', 'Йогурт из пастеризованного молока есть можно.', [SRC.nhsFoodsToAvoid]),
  },

  coffee: {
    id: 'coffee',
    emoji: '☕',
    name: { en: 'Coffee', ru: 'Кофе' },
    fromFood: { en: 'from this coffee', ru: 'из этого кофе' },
    serving: { grams: 177, label: { en: '1 small cup (6 oz)', ru: 'Маленькая чашка (около 180 мл)' } },
    components: [
      component(
        'caffeine',
        100,
        'mg',
        SRC.mlpCaffeine,
        'MedlinePlus gives 75 to 100 mg per 6-ounce cup; the upper value is shown. NHS gives 100 mg per cup of instant coffee and more for filter coffee.',
      ),
    ],
    journey: ['caffeine'],
    note: fact(
      'The advice is no more than 200 mg of caffeine a day, about 2 cups of instant coffee. Tea, cola and chocolate count too.',
      'Советуют не больше 200 мг кофеина в день: это примерно 2 чашки растворимого кофе. Чай, кола и шоколад тоже содержат кофеин.',
      [SRC.nhsFoodsToAvoid, SRC.acogCaffeine, SRC.mlpCaffeine],
      'Regional difference: ACOG and NHS share 200 mg a day (used here); WHO sets its threshold at 300 mg a day. NHS and MedlinePlus opened; the ACOG answer (under 200 mg a day) confirmed by the independent reviewer on 2026-12-17, not opened by the author.',
    ),
  },

  spinach: {
    id: 'spinach',
    emoji: '🥬',
    name: { en: 'Spinach', ru: 'Шпинат' },
    fromFood: { en: 'from this spinach', ru: 'из этого шпината' },
    serving: { grams: 90, label: { en: 'Half a cup, boiled', ru: 'Полстакана варёного шпината' } },
    components: [
      component('folate', 131, 'mcg', SRC.odsFolate, odsRow('Spinach, boiled, ½ cup: 131 mcg DFE')),
      component('iron', 3, 'mg', SRC.odsIron, `${odsRow('Spinach, boiled and drained, ½ cup: 3 mg')} The page notes spinach iron is poorly absorbed.`),
    ],
    journey: ['folate', 'iron'],
    note: fact(
      'Wash spinach well before eating to remove any soil, which can carry bacteria.',
      'Тщательно мойте шпинат: на нём может остаться земля, а в ней бывают бактерии.',
      [SRC.nhsFoodsToAvoid],
    ),
  },

  beef: {
    id: 'beef',
    emoji: '🥩',
    name: { en: 'Beef', ru: 'Говядина' },
    fromFood: { en: 'from this beef', ru: 'из этой говядины' },
    serving: { grams: 85, label: { en: '85 g (3 oz), lean, braised', ru: '85 г тушёной постной говядины' } },
    components: [
      component('choline', 117, 'mg', SRC.odsCholine, odsRow('Beef top round, separable lean only, braised, 3 ounces: 117 mg')),
      component('iron', 2, 'mg', SRC.odsIron, `${odsRow('Beef, braised bottom round, 3 ounces: 2 mg')} A different cut from the choline row.`),
    ],
    journey: ['iron', 'aminoAcids'],
    note: fact(
      'Cook beef thoroughly. Raw, undercooked or cured meat carries a small risk of toxoplasmosis, an infection best avoided in pregnancy.',
      'Готовьте говядину до полной готовности. Сырое, недоготовленное или вяленое мясо несёт небольшой риск токсоплазмоза, а этой инфекции во время беременности лучше избегать.',
      [SRC.nhsFoodsToAvoid],
      'Regional nuance: the NHS accepts whole steaks cooked well on the outside; US advice uses internal temperatures. "Thoroughly" is the cautious common ground.',
    ),
  },

  oats: {
    id: 'oats',
    emoji: '🌾',
    name: { en: 'Oats', ru: 'Овсянка' },
    fromFood: { en: 'from these oats', ru: 'из этой овсянки' },
    serving: { grams: 234, label: { en: '1 cup of cooked porridge', ru: 'Стакан готовой овсяной каши' } },
    // No allowed source gives per-serving amounts for plain oats. MedlinePlus names oats as an iron
    // source; NIDDK and the NHS describe starchy foods as broken down into simple sugars for energy.
    components: [],
    journey: ['glucose', 'iron'],
  },

  milk: {
    id: 'milk',
    emoji: '🥛',
    name: { en: 'Milk', ru: 'Молоко' },
    fromFood: { en: 'from this milk', ru: 'из этого молока' },
    serving: { grams: 245, label: { en: '1 cup of skimmed milk', ru: 'Стакан обезжиренного молока' } },
    components: [
      component('calcium', 299, 'mg', SRC.odsCalcium, odsRow('Milk, nonfat, 1 cup: 299 mg')),
      component('iodine', 84, 'mcg', SRC.odsIodine, `${odsRow('Milk, nonfat, 1 cup: 84 mcg')} The page reports a range of 38 to 160 mcg per cup.`),
    ],
    journey: ['calcium', 'iodine'],
    note: fact(
      'Choose pasteurised milk. Unpasteurised milk can carry listeria bacteria. The infection, listeriosis, can cause miscarriage or stillbirth, or make a newborn very unwell.',
      'Выбирайте пастеризованное молоко. В непастеризованном могут быть бактерии листерии. Вызываемая ими инфекция, листериоз, может привести к выкидышу или мертворождению либо к тяжёлой болезни новорождённого.',
      [SRC.nhsFoodsToAvoid],
    ),
  },

  orange: {
    id: 'orange',
    emoji: '🍊',
    name: { en: 'Orange', ru: 'Апельсин' },
    fromFood: { en: 'from this orange', ru: 'из этого апельсина' },
    serving: { grams: 96, label: { en: '1 small orange', ru: '1 небольшой апельсин' } },
    components: [component('folate', 29, 'mcg', SRC.odsFolate, odsRow('Orange, fresh, 1 small: 29 mcg DFE'))],
    journey: ['folate', 'glucose'],
    note: fact(
      'Vitamin C in oranges helps your body absorb iron from plant foods like lentils and spinach.',
      'Витамин C из апельсина помогает усваивать железо из растительной пищи, например из чечевицы и шпината.',
      [SRC.mlpIron],
    ),
  },

  broccoli: {
    id: 'broccoli',
    emoji: '🥦',
    name: { en: 'Broccoli', ru: 'Брокколи' },
    fromFood: { en: 'from this broccoli', ru: 'из этой брокколи' },
    serving: { grams: 78, label: { en: 'Half a cup, cooked', ru: 'Полстакана готовой брокколи' } },
    components: [
      component('folate', 52, 'mcg', SRC.odsFolate, odsRow('Broccoli, frozen, cooked, ½ cup: 52 mcg DFE')),
      component('choline', 31, 'mg', SRC.odsCholine, odsRow('Broccoli, chopped, boiled, drained, ½ cup: 31 mg')),
      component('iron', 1, 'mg', SRC.odsIron, odsRow('Broccoli, boiled, ½ cup: 1 mg')),
    ],
    journey: ['folate', 'calcium'],
  },

  bread: {
    id: 'bread',
    emoji: '🍞',
    name: { en: 'Bread', ru: 'Хлеб' },
    fromFood: { en: 'from this bread', ru: 'из этого хлеба' },
    serving: { grams: 32, label: { en: '1 slice of wholemeal bread', ru: '1 ломтик цельнозернового хлеба' } },
    components: [
      component('iron', 1, 'mg', SRC.odsIron, odsRow('Bread, whole wheat, 1 slice: 1 mg')),
      component('calcium', 30, 'mg', SRC.odsCalcium, odsRow('Bread, whole-wheat, 1 slice: 30 mg')),
    ],
    // Folate is left out: it depends on national rules for fortifying flour.
    journey: ['glucose'],
  },
}
