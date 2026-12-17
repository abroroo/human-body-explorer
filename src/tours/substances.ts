import type { L10n } from '../core/types'

/**
 * Substances carried from the gut to the liver (portal tour). `done` is the colour after the liver
 * has processed them; `weight` is their share of particles.
 * Order matters: particle `kind` indexes this list.
 */
export const SUBSTANCES: { id: string; color: string; done?: string; weight: number; name: L10n; doneName?: L10n }[] = [
  { id: 'glucose', color: '#ffd24a', weight: 4, name: { en: 'sugars', ru: 'сахара' } },
  { id: 'amino', color: '#c58cff', weight: 2, name: { en: 'amino acids', ru: 'аминокислоты' } },
  {
    id: 'toxin',
    color: '#ff4f8b',
    done: '#7ddc6a',
    weight: 2,
    name: { en: 'toxins, e.g. alcohol', ru: 'токсины, напр. алкоголь' },
    doneName: { en: 'made harmless', ru: 'обезврежены' },
  },
  {
    id: 'caffeine',
    color: '#c07a3a',
    done: '#f3e6c4',
    weight: 2,
    name: { en: 'caffeine', ru: 'кофеин' },
    doneName: { en: 'broken down', ru: 'расщеплён' },
  },
]

/** blood and gas colours of the circulation tour */
export const BLOOD = { poor: '#8e2449', rich: '#ff4436', urine: '#ffe066', o2: '#9fdcff', co2: '#c9c3d6' }
