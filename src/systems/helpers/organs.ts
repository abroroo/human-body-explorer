import type { OrganDef } from '../types'

/** Accessory organs: they never touch food but make the chemicals that digest it. */
export const helperOrgans: OrganDef[] = [
  {
    id: 'liver',
    system: 'helpers',
    meshes: ['liver'],
    color: '#97423a',
    roughness: 0.45,
    name: { en: 'Liver', ru: 'Печень' },
    func: {
      en: 'The body’s chemical factory. All nutrient-rich blood from the gut passes through it first: it stores sugar as glycogen, builds proteins and breaks down toxins, alcohol, caffeine and medicines. It also makes bile, which helps digest fat.',
      ru: 'Химическая фабрика организма. Вся богатая питательными веществами кровь от кишечника сначала проходит через неё: печень запасает сахар в виде гликогена, строит белки и обезвреживает токсины, алкоголь, кофеин и лекарства. Ещё она вырабатывает желчь, которая помогает переваривать жиры.',
    },
    size: { en: 'About 1.5 kg — the largest internal organ', ru: 'Около 1,5 кг — самый крупный внутренний орган' },
    time: { en: 'Food never enters it — nutrients arrive in blood', ru: 'Пища сюда не попадает — вещества приходят с кровью' },
    view: [-0.4, 0.1, 1],
  },
  {
    id: 'gallbladder',
    system: 'helpers',
    meshes: ['gallbladder'],
    color: '#6f9c4c',
    roughness: 0.35,
    name: { en: 'Gallbladder', ru: 'Желчный пузырь' },
    func: {
      en: 'A small pear-shaped pouch under the liver. It stores and concentrates bile between meals. After a fatty meal it squeezes bile into the duodenum, where bile breaks fat into tiny droplets that enzymes can digest.',
      ru: 'Небольшой грушевидный мешочек под печенью. Между приёмами пищи накапливает и концентрирует желчь. После жирной еды сокращается и выбрасывает желчь в двенадцатиперстную кишку, где она дробит жир на мелкие капли, доступные ферментам.',
    },
    size: { en: '7–10 cm long, holds about 30–50 mL', ru: 'Длина 7–10 см, объём около 30–50 мл' },
    time: { en: 'Food never enters it', ru: 'Пища сюда не попадает' },
    view: [-0.7, -0.3, 1],
  },
  {
    id: 'pancreas',
    system: 'helpers',
    meshes: ['pancreas'],
    color: '#e6c27c',
    name: { en: 'Pancreas', ru: 'Поджелудочная железа' },
    func: {
      en: 'A gland tucked behind the stomach. It pours about 1.5 L of juice a day into the duodenum, with enzymes for carbohydrates, proteins and fats plus bicarbonate to neutralise acid. It also releases insulin and glucagon to control blood sugar.',
      ru: 'Железа, скрытая за желудком. Выделяет в двенадцатиперстную кишку около 1,5 л сока в сутки — ферменты для углеводов, белков и жиров и бикарбонат для нейтрализации кислоты. Также выделяет инсулин и глюкагон, управляющие уровнем сахара в крови.',
    },
    size: { en: 'About 15 cm long', ru: 'Длина около 15 см' },
    time: { en: 'Food never enters it', ru: 'Пища сюда не попадает' },
    view: [0, -0.4, 1],
  },
]
