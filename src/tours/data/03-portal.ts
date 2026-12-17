import { add, LOBULE_AT } from '../../micro/places'
import { SUBSTANCES } from '../substances'
import type { Tour } from '../types'

const VEINS = ['mesentericVeins', 'splenicVein', 'portalVein', 'hepaticVeins', 'venaCava']
const PORTAL = { type: 'flow', flow: 'portal', count: 300, size: 0.016, speed: 0.38, emissive: 0.7, prewarm: true }

const legend = [
  ...SUBSTANCES.map((s) => ({
    color: s.color,
    label: s.done ? { en: `${s.name.en} → ${s.doneName!.en}`, ru: `${s.name.ru} → ${s.doneName!.ru}` } : s.name,
  })),
]

const tour: Tour = {
  id: 'portal',
  icon: '🧪',
  title: { en: 'Portal route', ru: 'Воротный путь' },
  summary: { en: 'Gut blood visits the liver first', ru: 'Кровь от кишечника сначала идёт в печень' },
  legend,
  steps: [
    {
      title: { en: 'The gut’s own road to the liver', ru: 'Отдельная дорога от кишечника к печени' },
      caption: {
        en: 'Blood from the stomach, intestines, pancreas and spleen does not go straight back to the heart. It first gathers in the portal vein and passes through the liver, which checks and processes everything absorbed from food.',
        ru: 'Кровь от желудка, кишечника, поджелудочной железы и селезёнки не возвращается сразу к сердцу. Сначала она собирается в воротную вену и проходит через печень, которая проверяет и перерабатывает всё, что всосалось из пищи.',
      },
      duration: 10,
      camera: { target: [-0.15, -0.85, 0.3], dir: [0.12, 0.1, 1], distance: 8.4 },
      systems: ['digestive', 'helpers'],
      show: [...VEINS, 'spleen'],
      focus: ['portalVein', 'liver', 'mesentericVeins'],
      xray: { liver: 0.4, stomach: 0.2, jejunum: 0.35, ileum: 0.3, colon: 0.2, pancreas: 0.5 },
      ghost: 0.12,
      body: 0.6,
      effects: [PORTAL],
    },
    {
      title: { en: 'Collecting from the intestine', ru: 'Сбор крови от кишечника' },
      caption: {
        en: 'Dozens of small veins drain the loops of intestine into the superior mesenteric vein; veins from the colon and spleen join too. After a meal this blood carries sugars and amino acids, plus whatever came with the food: alcohol, caffeine or medicines.',
        ru: 'Десятки мелких вен собирают кровь от петель кишки в верхнюю брыжеечную вену; к ним присоединяются вены от толстой кишки и селезёнки. После еды эта кровь несёт сахара и аминокислоты, а также всё, что пришло с пищей: алкоголь, кофеин или лекарства.',
      },
      duration: 11,
      camera: { target: [-0.1, -1.4, 0.35], dir: [0.15, 0.05, 1], distance: 5 },
      systems: ['digestive', 'helpers'],
      show: VEINS,
      focus: ['mesentericVeins', 'jejunum', 'ileum'],
      xray: { jejunum: 0.3, ileum: 0.25, colon: 0.2, liver: 0.3, stomach: 0.2 },
      ghost: 0.1,
      body: 0.5,
      effects: [PORTAL],
    },
    {
      title: { en: 'The portal vein', ru: 'Воротная вена' },
      caption: {
        en: 'Behind the pancreas the veins merge into the portal vein, about 8 cm long and 1 cm wide. It brings the liver about three quarters of its blood; the rest is oxygen-rich blood from the hepatic artery.',
        ru: 'За поджелудочной железой вены сливаются в воротную вену длиной около 8 см и шириной около 1 см. Она приносит печени примерно три четверти её крови; остальное — богатая кислородом кровь из печёночной артерии.',
      },
      duration: 10,
      camera: { target: [-0.22, -0.6, 0.25], dir: [0.35, 0.1, 1], distance: 3 },
      systems: ['digestive', 'helpers'],
      show: VEINS,
      hide: ['stomach', 'jejunum', 'ileum', 'colon'],
      focus: ['portalVein', 'splenicVein', 'pancreas'],
      xray: { pancreas: 0.35, liver: 0.3, duodenum: 0.4, gallbladder: 0.5 },
      ghost: 0.12,
      body: 0.45,
      labels: ['portalVein', 'splenicVein', 'mesentericVeins', 'pancreas'],
      effects: [PORTAL],
    },
    {
      title: { en: 'Into the liver', ru: 'Внутри печени' },
      caption: {
        en: 'In the liver the portal vein branches again and again, down to tiny leaky capillaries called sinusoids. Blood slows down there, so liver cells have time to take things out and change them. Watch the colours change.',
        ru: 'В печени воротная вена ветвится снова и снова, вплоть до крошечных проницаемых капилляров — синусоидов. Там кровь замедляется, и клетки печени успевают забрать вещества и изменить их. Следите за сменой цвета.',
      },
      duration: 12,
      camera: { target: [-0.35, -0.15, 0.25], dir: [0.25, 0.15, 1], distance: 3.6 },
      systems: ['helpers'],
      show: VEINS,
      hide: ['pancreas'],
      focus: ['liver', 'portalVein', 'hepaticVeins'],
      xray: { liver: 0.2, gallbladder: 0.5 },
      ghost: 0.12,
      body: 0.4,
      effects: [PORTAL],
    },
    {
      title: { en: 'A liver lobule', ru: 'Печёночная долька' },
      caption: {
        en: 'The liver is built from about a million six-sided lobules, each roughly 1 mm across. Blood enters at the corners, trickles inward along sinusoids between plates of liver cells, and leaves by the central vein. Bile flows the other way, out to the corners.',
        ru: 'Печень состоит примерно из миллиона шестигранных долек, каждая около 1 мм. Кровь входит в углах, медленно течёт к центру по синусоидам между пластинками клеток печени и уходит через центральную вену. Жёлчь течёт в обратную сторону — к углам.',
      },
      duration: 13,
      camera: { target: LOBULE_AT, dir: [0.12, 0.3, 1], distance: 4.3 },
      micro: 'lobule',
      labels: ['lTriad', 'lSinusoid', 'lCentral', 'lHepatocytes', 'lBile'],
      effects: [{ type: 'micro', scene: 'lobule', mag: '×100' }],
    },
    {
      title: { en: 'What the liver cells do', ru: 'Что делают клетки печени' },
      caption: {
        en: 'Liver cells store spare sugar as glycogen, use amino acids to build proteins, and change toxins such as alcohol (pink → green) and caffeine (brown → cream) into forms the body can get rid of. Some of the changed waste leaves in bile.',
        ru: 'Клетки печени запасают лишний сахар в виде гликогена, строят белки из аминокислот и превращают токсины, например алкоголь (розовый → зелёный), и кофеин (коричневый → кремовый) в формы, которые организм может вывести. Часть отходов уходит с жёлчью.',
      },
      duration: 15,
      clock: { en: 'caffeine: half gone in ~5 h', ru: 'кофеин: половина за ~5 ч' },
      camera: { target: add(LOBULE_AT, [0.3, 0.25, 0]), dir: [-0.1, 0.25, 1], distance: 2.9 },
      micro: 'lobule',
      labels: ['lHepatocytes', 'lBile', 'lCentral'],
      effects: [{ type: 'micro', scene: 'lobule', mag: '×100', substances: true }],
    },
    {
      title: { en: 'Out through the hepatic veins', ru: 'Выход через печёночные вены' },
      caption: {
        en: 'Processed blood collects in three hepatic veins, which empty into the inferior vena cava just below the heart. From there it is pumped through the lungs and then out to the whole body.',
        ru: 'Обработанная кровь собирается в три печёночные вены, которые впадают в нижнюю полую вену прямо под сердцем. Оттуда она прокачивается через лёгкие, а затем расходится по всему телу.',
      },
      duration: 11,
      camera: { target: [-0.2, 0.12, 0.2], dir: [0.3, 0.15, 1], distance: 3.9 },
      systems: ['helpers'],
      show: [...VEINS, 'heart'],
      hide: ['pancreas', 'gallbladder'],
      focus: ['hepaticVeins', 'venaCava', 'heart'],
      xray: { liver: 0.2, heart: 0.3 },
      ghost: 0.12,
      body: 0.4,
      effects: [PORTAL, { type: 'pulse', organ: 'heart', amp: 0.035, rate: 1.15, style: 'heart' }],
    },
    {
      title: { en: 'Where the waste goes', ru: 'Куда уходят отходы' },
      caption: {
        en: 'Changed waste has two exits. Some goes into bile, flows into the intestine and leaves with stool. The rest travels in the blood to the kidneys, which filter it into urine (yellow).',
        ru: 'У обезвреженных отходов два выхода. Часть уходит с жёлчью в кишечник и выводится со стулом. Остальное с кровью попадает в почки, которые отфильтровывают его в мочу (жёлтая).',
      },
      duration: 13,
      camera: { target: [-0.05, -1.35, 0.0], dir: [0.1, 0.12, 1], distance: 9.6 },
      systems: ['helpers', 'urinary'],
      show: ['duodenum', 'aorta', 'venaCava'],
      hide: ['adrenals', 'pancreas'],
      focus: ['gallbladder', 'kidneys', 'bladder', 'duodenum'],
      xray: { liver: 0.3, duodenum: 0.45, kidneys: 0.45, bladder: 0.5, aorta: 0.4, venaCava: 0.3 },
      ghost: 0.15,
      body: 0.55,
      labels: ['liver', 'gallbladder', 'duodenum', 'kidneys', 'ureters', 'bladder'],
      effects: [
        { type: 'flow', flow: 'bileWaste', count: 90, size: 0.02, speed: 0.4, color: '#5fd65a', emissive: 0.45, prewarm: true },
        { type: 'flow', flow: 'renalWaste', count: 130, size: 0.02, speed: 0.5, emissive: 0.45, prewarm: true },
      ],
    },
    {
      title: { en: 'Why it matters: first pass', ru: 'Почему это важно: первое прохождение' },
      caption: {
        en: 'Because everything swallowed meets the liver first, some medicines are partly broken down before they reach the rest of the body. This is the first-pass effect, and it is why some drugs are given as injections, patches or tablets under the tongue.',
        ru: 'Поскольку всё проглоченное сначала попадает в печень, часть некоторых лекарств разрушается ещё до того, как они достигнут остального тела. Это эффект первого прохождения — поэтому некоторые препараты вводят уколом, пластырем или таблеткой под язык.',
      },
      duration: 12,
      camera: { target: [-0.15, -0.65, 0.3], dir: [0.12, 0.1, 1], distance: 8.8 },
      systems: ['digestive', 'helpers'],
      show: [...VEINS, 'heart'],
      focus: ['portalVein', 'liver', 'hepaticVeins', 'mesentericVeins'],
      xray: { liver: 0.35, stomach: 0.2, jejunum: 0.3, ileum: 0.3, colon: 0.2, heart: 0.5 },
      ghost: 0.12,
      body: 0.6,
      effects: [PORTAL, { type: 'pulse', organ: 'heart', amp: 0.03, rate: 1.15, style: 'heart' }],
    },
  ],
}

export default tour
