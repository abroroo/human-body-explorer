import type { Food, FoodId } from '../shared/types'

/**
 * STUB (workstream E replaces it). The 12 foods. Names and "from this …" phrases are real; every
 * number, component and journey choice still needs E's sourced data. `[stub]` marks placeholders.
 */
const food = (id: FoodId, emoji: string, en: string, ru: string, fromEn: string, fromRu: string, journey: Food['journey']): Food => ({
  id,
  emoji,
  name: { en, ru },
  fromFood: { en: fromEn, ru: fromRu },
  serving: { grams: 0, label: { en: '[stub] one serving', ru: '[stub] одна порция' } },
  components: [],
  journey,
})

export const FOODS: Record<FoodId, Food> = {
  eggs: food('eggs', '🥚', 'Eggs', 'Яйца', 'from these eggs', 'из этих яиц', ['choline', 'aminoAcids']),
  lentils: food('lentils', '🫘', 'Lentils', 'Чечевица', 'from these lentils', 'из этой чечевицы', ['folate', 'iron']),
  salmon: food('salmon', '🐟', 'Salmon', 'Лосось', 'from this salmon', 'из этого лосося', ['dha', 'aminoAcids']),
  yogurt: food('yogurt', '🥣', 'Yogurt', 'Йогурт', 'from this yogurt', 'из этого йогурта', ['calcium', 'aminoAcids']),
  coffee: food('coffee', '☕', 'Coffee', 'Кофе', 'from this coffee', 'из этого кофе', ['caffeine']),
  spinach: food('spinach', '🥬', 'Spinach', 'Шпинат', 'from this spinach', 'из этого шпината', ['folate', 'iron']),
  beef: food('beef', '🥩', 'Beef', 'Говядина', 'from this beef', 'из этой говядины', ['iron', 'aminoAcids']),
  oats: food('oats', '🌾', 'Oats', 'Овсянка', 'from these oats', 'из этой овсянки', ['glucose', 'iron']),
  milk: food('milk', '🥛', 'Milk', 'Молоко', 'from this milk', 'из этого молока', ['calcium', 'iodine']),
  orange: food('orange', '🍊', 'Orange', 'Апельсин', 'from this orange', 'из этого апельсина', ['glucose', 'folate']),
  broccoli: food('broccoli', '🥦', 'Broccoli', 'Брокколи', 'from this broccoli', 'из этой брокколи', ['folate', 'calcium']),
  bread: food('bread', '🍞', 'Bread', 'Хлеб', 'from this bread', 'из этого хлеба', ['glucose']),
}
