import type { OrganDef } from '../types'

export const urinaryOrgans: OrganDef[] = [
  {
    id: 'kidneys',
    system: 'urinary',
    meshes: ['kidneyRight', 'kidneyLeft'],
    color: '#a04d40',
    roughness: 0.45,
    name: { en: 'Kidneys', ru: 'Почки' },
    func: {
      en: 'Two bean-shaped filters at the back of the abdomen. About a fifth of all pumped blood flows through them. Around a million tiny filters (nephrons) in each kidney remove waste and extra water and salt, which leave as urine.',
      ru: 'Два бобовидных фильтра у задней стенки живота. Через них проходит около пятой части всей перекачиваемой крови. Примерно миллион крошечных фильтров (нефронов) в каждой почке удаляют отходы и лишние воду и соли, которые выводятся с мочой.',
    },
    size: { en: 'About 11 cm long; filter ~180 L/day, make ~1.5 L urine', ru: 'Длина около 11 см; фильтруют ~180 л в сутки, образуют ~1,5 л мочи' },
    view: [0, 0, -1],
  },
  {
    id: 'ureters',
    minor: true,
    system: 'urinary',
    meshes: ['ureters'],
    color: '#d6b26a',
    name: { en: 'Ureters', ru: 'Мочеточники' },
    func: {
      en: 'Two thin muscular tubes that carry urine from the kidneys to the bladder, pushed along by gentle waves of contraction.',
      ru: 'Две тонкие мышечные трубки, по которым моча идёт из почек в мочевой пузырь, проталкиваемая мягкими волнами сокращений.',
    },
    size: { en: 'About 25–30 cm long, 3–4 mm wide', ru: 'Длина около 25–30 см, ширина 3–4 мм' },
    view: [0, 0, -1],
  },
  {
    id: 'bladder',
    system: 'urinary',
    meshes: ['bladder'],
    color: '#d9b46c',
    name: { en: 'Urinary bladder', ru: 'Мочевой пузырь' },
    func: {
      en: 'A stretchy muscular bag that stores urine. As it fills, stretch sensors tell the brain it is time to empty it.',
      ru: 'Растяжимый мышечный мешок для хранения мочи. По мере наполнения датчики растяжения сообщают мозгу, что пора его опорожнить.',
    },
    size: { en: 'Comfortably holds about 400–600 mL', ru: 'Комфортно вмещает около 400–600 мл' },
    view: [0, 0.2, 1],
  },
  {
    id: 'adrenals',
    minor: true,
    system: 'urinary',
    meshes: ['adrenals'],
    color: '#d99a4e',
    name: { en: 'Adrenal glands', ru: 'Надпочечники' },
    func: {
      en: 'Not part of the urinary system, but they sit on top of the kidneys. These small glands release hormones such as adrenaline and cortisol.',
      ru: 'Не относятся к мочевой системе, но лежат на верхушках почек. Эти небольшие железы выделяют гормоны, например адреналин и кортизол.',
    },
    size: { en: 'About 5 cm long, 4–5 g each', ru: 'Длина около 5 см, масса 4–5 г каждый' },
    view: [0, 0.2, -1],
  },
]
