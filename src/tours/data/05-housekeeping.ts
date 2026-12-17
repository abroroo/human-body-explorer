import type { EffectSpec, Tour } from '../types'

/** hollow organs see-through, so what is inside shows */
const XRAY = { stomach: 0.3, duodenum: 0.36, jejunum: 0.34, ileum: 0.34, colon: 0.32, rectum: 0.36 }
const DEBRIS = ['#b89f80', '#9cc070', '#e2d8c6', '#c9b28c']
const STOOL = ['#7a5232', '#8a6040', '#6b4528']
const GUT = { target: [-0.05, -1.25, 0.25] as [number, number, number], dir: [0.12, 0.08, 1] as [number, number, number], distance: 8.4 }

/** the Phase III front: one strong contraction from the lower stomach to the end of the small intestine */
const MMC_HOLD: [number, number] = [0.06, 0.94]
const MMC: EffectSpec[] = [
  { type: 'routeWave', from: 'stomach:0.45', to: 'ileum:1', amp: 0.045, width: 1.4, hold: MMC_HOLD },
  { type: 'sweep', from: 'stomach:0.45', to: 'ileum:1', hold: MMC_HOLD, count: 160, size: 0.02, palette: DEBRIS, ahead: 0.16, stop: 'colon:0.04', glow: '#ffcf9a' },
]

const tour: Tour = {
  id: 'housekeeping',
  icon: '🧹',
  title: { en: 'Gut housekeeping', ru: 'Уборка в кишечнике' },
  summary: { en: 'Cleaning waves between meals, colon mass movements', ru: 'Волны очистки между едой и массовые сокращения толстой кишки' },
  legend: [
    { color: DEBRIS[0], label: { en: 'leftover food', ru: 'остатки пищи' } },
    { color: DEBRIS[1], label: { en: 'bacteria', ru: 'бактерии' } },
    { color: DEBRIS[2], label: { en: 'old cells, mucus', ru: 'старые клетки, слизь' } },
  ],
  timeline: [
    { label: { en: 'Fasting', ru: 'Натощак' }, time: { en: 'every ~90 min', ru: 'каждые ~90 мин' }, steps: [0, 1, 2, 3], color: '#8ac8e0' },
    { label: { en: 'After a meal', ru: 'После еды' }, time: { en: '3–5 h', ru: '3–5 ч' }, steps: [4], color: '#b8e08a' },
    { label: { en: 'Colon', ru: 'Толстая кишка' }, time: { en: '1–3 times a day', ru: '1–3 раза в день' }, steps: [5], color: '#e0b48a' },
  ],
  steps: [
    {
      title: { en: 'Between meals', ru: 'Между приёмами пищи' },
      caption: {
        en: 'When the stomach and small intestine are empty, they do not just rest. Leftover bits of food, old cells, mucus and bacteria lie scattered along the way, and the gut runs a cleaning programme to clear them out.',
        ru: 'Когда желудок и тонкая кишка пусты, они не просто отдыхают. Вдоль пути остаются кусочки пищи, старые клетки, слизь и бактерии, и кишечник запускает программу уборки, чтобы их убрать.',
      },
      duration: 9,
      camera: GUT,
      systems: ['digestive'],
      hide: ['mouth', 'jaw', 'pharynx'],
      focus: ['stomach', 'jejunum', 'ileum'],
      xray: XRAY,
      ghost: 0.25,
      body: 0.55,
      effects: [{ type: 'sweep', from: 'stomach:0.45', to: 'ileum:1', idle: true, count: 160, size: 0.02, palette: DEBRIS }],
    },
    {
      title: { en: 'A cycle in three phases', ru: 'Цикл из трёх фаз' },
      caption: {
        en: 'This programme, the migrating motor complex, repeats about every 90 minutes. Phase I is quiet (about an hour), Phase II brings irregular twitches, and Phase III is a short burst of strong, regular contractions. The hormone motilin helps start it.',
        ru: 'Эта программа — мигрирующий моторный комплекс — повторяется примерно каждые 90 минут. Фаза I — покой (около часа), в фазе II появляются нерегулярные сокращения, а фаза III — короткая серия сильных ритмичных сокращений. Запустить её помогает гормон мотилин.',
      },
      duration: 12,
      clock: { en: 'cycle ≈ 90–120 min', ru: 'цикл ≈ 90–120 мин' },
      camera: { target: [-0.05, -0.75, 0.3], dir: [0.3, 0.1, 1], distance: 5.4 },
      systems: ['digestive'],
      hide: ['mouth', 'jaw', 'pharynx', 'colon', 'rectum'],
      focus: ['stomach', 'duodenum', 'jejunum'],
      xray: XRAY,
      ghost: 0.2,
      body: 0.5,
      effects: [
        { type: 'sweep', from: 'stomach:0.45', to: 'ileum:1', idle: true, count: 160, size: 0.02, palette: DEBRIS },
        { type: 'waves', organ: 'stomach', count: 2, speed: 0.05, amp: 0.012, width: 0.05, u0: 0.35, u1: 1 },
        { type: 'waves', organ: 'jejunum', count: 3, speed: 0.05, amp: 0.01, width: 0.02 },
      ],
    },
    {
      title: { en: 'Phase III: the sweep', ru: 'Фаза III: волна очистки' },
      caption: {
        en: 'Strong contractions start in the stomach, the outlet valve opens wide, and the wave travels slowly all the way down the small intestine, pushing leftovers, cells and bacteria into the colon. This keeps bacteria from building up where food is absorbed.',
        ru: 'Сильные сокращения начинаются в желудке, его выходной клапан широко открывается, и волна медленно проходит по всей тонкой кишке, сталкивая остатки, клетки и бактерии в толстую кишку. Так бактерии не накапливаются там, где всасывается пища.',
      },
      duration: 18,
      clock: { en: 'the wave takes ~1.5 h', ru: 'волна идёт ~1,5 ч' },
      camera: GUT,
      systems: ['digestive'],
      hide: ['mouth', 'jaw', 'pharynx'],
      focus: ['stomach', 'jejunum', 'ileum'],
      xray: XRAY,
      ghost: 0.25,
      body: 0.55,
      effects: MMC,
    },
    {
      title: { en: 'Why your tummy rumbles', ru: 'Почему урчит в животе' },
      caption: {
        en: 'The loud rumbling of an empty stomach is often Phase III squeezing gas and fluid along. The hunger hormone ghrelin, made by the empty stomach, rises at the same time.',
        ru: 'Громкое урчание пустого желудка — часто это фаза III, проталкивающая газ и жидкость. Одновременно растёт уровень гормона голода грелина, который вырабатывает пустой желудок.',
      },
      duration: 11,
      camera: { target: [0.0, -0.4, 0.2], dir: [0.35, 0.1, 1], distance: 3.6 },
      systems: ['digestive'],
      hide: ['mouth', 'jaw', 'pharynx', 'jejunum', 'ileum', 'colon', 'rectum'],
      focus: ['stomach', 'duodenum'],
      xray: { stomach: 0.3, duodenum: 0.4 },
      ghost: 0.2,
      body: 0.45,
      effects: [
        { type: 'waves', organ: 'stomach', count: 3, speed: 0.22, amp: 0.05, width: 0.06, u0: 0.3, u1: 1 },
        { type: 'flow', flow: 'chyme', count: 50, size: 0.022, speed: 0.55, palette: ['#dfe9f5', '#cfe0f0'], emissive: 0.3 },
        { type: 'sweep', from: 'stomach:0.45', to: 'stomach:1', idle: true, count: 30, size: 0.022, palette: DEBRIS },
      ],
    },
    {
      title: { en: 'Eating switches the pattern', ru: 'Еда переключает режим' },
      caption: {
        en: 'Food stops the cleaning cycle. The small intestine changes to a fed pattern: rings of muscle squeeze here and there, chopping and mixing the chyme back and forth (segmentation) so it touches as much of the wall as possible.',
        ru: 'Еда останавливает цикл уборки. Тонкая кишка переходит в режим после еды: кольца мышц сжимаются то тут, то там, перемешивая химус туда-обратно (сегментация), чтобы он касался как можно большей поверхности стенки.',
      },
      duration: 12,
      camera: { target: [-0.05, -1.55, 0.3], dir: [0.15, 0.08, 1], distance: 5.2 },
      systems: ['digestive'],
      hide: ['mouth', 'jaw', 'pharynx'],
      focus: ['jejunum', 'ileum'],
      xray: XRAY,
      ghost: 0.2,
      body: 0.5,
      effects: [
        { type: 'waves', organ: 'jejunum', count: 4, speed: 0.025, amp: 0.03, width: 0.012 },
        { type: 'waves', organ: 'ileum', count: 4, speed: 0.02, amp: 0.028, width: 0.01 },
        { type: 'sweep', from: 'jejunum:0', to: 'ileum:1', idle: true, count: 140, size: 0.024, palette: ['#e2c27c', '#d9b46a', '#ecd398'], spread: 0.5 },
      ],
    },
    {
      title: { en: 'Mass movements in the colon', ru: 'Массовые сокращения толстой кишки' },
      caption: {
        en: 'The colon mostly churns slowly, but a few times a day, often soon after a meal (the gastrocolic reflex), a strong mass movement pushes its contents a long way toward the rectum. That is when you feel the urge to go.',
        ru: 'Толстая кишка в основном медленно перемешивает содержимое, но несколько раз в день, часто вскоре после еды (гастроколический рефлекс), сильное массовое сокращение проталкивает содержимое далеко к прямой кишке. Тогда и возникает позыв.',
      },
      duration: 15,
      clock: { en: '1–3 times a day', ru: '1–3 раза в день' },
      camera: { target: [-0.05, -1.75, 0.1], dir: [0.1, 0.12, 1], distance: 7.4 },
      systems: ['digestive'],
      hide: ['mouth', 'jaw', 'pharynx', 'esophagus'],
      focus: ['colon', 'rectum'],
      xray: { ...XRAY, jejunum: 0.08, ileum: 0.08, stomach: 0.15 },
      ghost: 0.1,
      body: 0.55,
      effects: [
        { type: 'routeWave', from: 'colon:0.28', to: 'colon:0.96', amp: 0.06, width: 2.2, hold: [0.1, 0.85] },
        { type: 'sweep', from: 'colon:0.3', to: 'colon:0.95', hold: [0.1, 0.85], count: 70, size: 0.045, palette: STOOL, ahead: 0.3, spread: 0.45, stop: 'rectum:0.35', glow: '#ffcf9a' },
        { type: 'flow', flow: 'bacteria', count: 60, size: 0.012, speed: 0.15, color: '#8fd16a', emissive: 0.4 },
      ],
    },
    {
      title: { en: 'A self-cleaning tube', ru: 'Самоочищающаяся трубка' },
      caption: {
        en: 'Between meals the cleaning waves keep the small intestine tidy; after meals mass movements move waste along the colon. When the cleaning waves fail, bacteria can overgrow in the small intestine, a condition called SIBO.',
        ru: 'Между приёмами пищи волны очистки поддерживают порядок в тонкой кишке, а после еды массовые сокращения продвигают отходы по толстой кишке. Если волны очистки нарушены, бактерии могут чрезмерно размножиться в тонкой кишке — это называется СИБР.',
      },
      duration: 12,
      camera: { target: [0, -0.5, 0], dir: [0.15, 0.08, 1], distance: 13 },
      systems: ['digestive'],
      focus: ['stomach', 'jejunum', 'ileum', 'colon'],
      xray: { ...XRAY, esophagus: 0.4 },
      ghost: 0.25,
      body: 0.6,
      effects: MMC,
    },
  ],
}

export default tour
