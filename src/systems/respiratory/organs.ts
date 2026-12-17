import type { OrganDef } from '../types'

export const respiratoryOrgans: OrganDef[] = [
  {
    id: 'lungs',
    system: 'respiratory',
    meshes: ['lungRight', 'lungLeft'],
    color: '#eaa8b2',
    roughness: 0.7,
    name: { en: 'Lungs', ru: 'Лёгкие' },
    func: {
      en: 'Two spongy organs filled with hundreds of millions of tiny air sacs (alveoli) wrapped in capillaries. Oxygen passes from the air into the blood, and carbon dioxide passes out to be breathed away. The right lung has 3 lobes, the left has 2.',
      ru: 'Два губчатых органа, заполненных сотнями миллионов крошечных воздушных мешочков (альвеол), оплетённых капиллярами. Кислород переходит из воздуха в кровь, а углекислый газ — из крови в воздух и выдыхается. В правом лёгком 3 доли, в левом — 2.',
    },
    size: { en: 'Gas-exchange surface about 70 m² — half a tennis court', ru: 'Поверхность газообмена около 70 м² — половина теннисного корта' },
    time: { en: 'Blood crosses a lung capillary in under a second', ru: 'Кровь проходит лёгочный капилляр меньше чем за секунду' },
    view: [0, 0.1, 1],
  },
  {
    id: 'trachea',
    minor: true,
    system: 'respiratory',
    meshes: ['trachea'],
    color: '#dcc6b2',
    anchor: [0, 2.82, 0.14],
    name: { en: 'Trachea & bronchi', ru: 'Трахея и бронхи' },
    func: {
      en: 'The windpipe, held open by C-shaped rings of cartilage, carries air to the lungs. It splits into two bronchi that branch again and again, like an upside-down tree, down to the alveoli.',
      ru: 'Дыхательное горло: его держат открытым C-образные хрящевые кольца. Оно проводит воздух к лёгким и делится на два бронха, которые ветвятся снова и снова, как перевёрнутое дерево, вплоть до альвеол.',
    },
    size: { en: 'Trachea about 10–12 cm long, 2 cm wide', ru: 'Трахея: длина около 10–12 см, ширина около 2 см' },
    view: [0.3, 0.1, 1],
  },
]
