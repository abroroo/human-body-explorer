import { add, MICRO_AT, VILLI_AT, VILLUS_AT, WALL_AT } from '../../micro/places'
import type { Tour } from '../types'

const SUGAR = '#ffd24a'
const AMINO = '#c58cff'
const FAT = '#ffe14d'

const tour: Tour = {
  id: 'absorption',
  icon: '🔬',
  title: { en: 'Absorption zoom', ru: 'Всасывание крупным планом' },
  summary: { en: 'Into the gut wall: villi, cells, capillaries', ru: 'Внутрь стенки кишки: ворсинки, клетки, капилляры' },
  legend: [
    { color: SUGAR, label: { en: 'sugars', ru: 'сахара' } },
    { color: AMINO, label: { en: 'amino acids', ru: 'аминокислоты' } },
    { color: FAT, label: { en: 'fats', ru: 'жиры' } },
  ],
  steps: [
    {
      title: { en: 'Where food enters the body', ru: 'Где пища попадает в организм' },
      caption: {
        en: 'Digestion breaks food into molecules small enough to cross the gut wall: sugars, amino acids, fats, vitamins and minerals. Most of this happens in the small intestine. Let’s zoom into its wall.',
        ru: 'Пищеварение расщепляет пищу на молекулы, достаточно мелкие, чтобы пройти через стенку кишки: сахара, аминокислоты, жиры, витамины и минералы. Больше всего этого происходит в тонкой кишке. Заглянем в её стенку.',
      },
      duration: 8,
      camera: { target: MICRO_AT, dir: [0.3, 0.15, 1], distance: 3.4 },
      systems: ['digestive'],
      show: ['mesentericVeins'],
      focus: ['jejunum', 'ileum'],
      xray: { jejunum: 0.75, ileum: 0.55, colon: 0.15, stomach: 0.3 },
      ghost: 0.15,
      body: 0.5,
      effects: [{ type: 'flow', flow: 'nutrients', count: 120, size: 0.011, speed: 0.3, color: SUGAR, emissive: 0.9 }],
    },
    {
      title: { en: 'Inside the wall', ru: 'Внутри стенки' },
      caption: {
        en: 'The lining is pleated into circular folds and covered in a velvet of tiny villi. Beneath it is a layer full of blood and lymph vessels, then two muscle layers that squeeze food along.',
        ru: 'Слизистая собрана в циркулярные складки и покрыта бархатом крошечных ворсинок. Под ней — слой, полный кровеносных и лимфатических сосудов, а снаружи — два мышечных слоя, которые продвигают пищу.',
      },
      duration: 11,
      camera: { target: WALL_AT, dir: [0.55, 0.3, 1], distance: 3.2 },
      micro: 'wall',
      labels: ['mFolds', 'mVilliCoat', 'mVessels', 'mMuscle'],
      effects: [{ type: 'micro', scene: 'wall', mag: '×5' }],
    },
    {
      title: { en: 'A forest of villi', ru: 'Лес ворсинок' },
      caption: {
        en: 'Each fold carries thousands of villi, finger-like bumps 0.5–1 mm tall. Folds, villi and microvilli together give a surface of about 30 m², roughly the floor of a small flat.',
        ru: 'Каждая складка несёт тысячи ворсинок — пальцевидных выростов высотой 0,5–1 мм. Складки, ворсинки и микроворсинки вместе дают поверхность около 30 м² — примерно как пол небольшой квартиры.',
      },
      duration: 11,
      camera: { target: add(VILLI_AT, [0, 0.12, 0]), dir: [0.3, 0.5, 1], distance: 2.5 },
      micro: 'villi',
      labels: ['mVillus', 'mCrypt'],
      effects: [{ type: 'micro', scene: 'villi', mag: '×40' }],
    },
    {
      title: { en: 'Just one cell thick', ru: 'Толщиной в одну клетку' },
      caption: {
        en: 'A villus is covered by a single layer of cells. Their outer side bristles with microvilli that carry the last digestive enzymes. Inside run blood capillaries and a lymph vessel, the lacteal. Worn cells are replaced every 3–5 days.',
        ru: 'Ворсинка покрыта одним слоем клеток. Их наружная сторона усеяна микроворсинками с последними пищеварительными ферментами. Внутри проходят кровеносные капилляры и лимфатический млечный сосуд. Изношенные клетки заменяются каждые 3–5 дней.',
      },
      duration: 13,
      camera: { target: add(VILLUS_AT, [0, 0.8, 0]), dir: [0.35, 0.15, 1], distance: 3.2 },
      micro: 'villus',
      labels: ['mCells', 'mBrush', 'mCapillaries', 'mLacteal'],
      effects: [{ type: 'micro', scene: 'villus', mag: '×300' }],
    },
    {
      title: { en: 'Sugars and amino acids go into the blood', ru: 'Сахара и аминокислоты уходят в кровь' },
      caption: {
        en: 'Sugars (gold) and amino acids (violet) are carried through the cells and into the capillaries. This blood leaves the gut in the mesenteric veins and goes to the liver first.',
        ru: 'Сахара (золотые) и аминокислоты (фиолетовые) переносятся через клетки в капилляры. Эта кровь уходит от кишки по брыжеечным венам и сначала попадает в печень.',
      },
      duration: 14,
      camera: { target: add(VILLUS_AT, [0, 0.78, 0]), dir: [0.2, 0.15, 1], distance: 3.3 },
      micro: 'villus',
      labels: ['mCells', 'mCapillaries'],
      effects: [{ type: 'micro', scene: 'villus', mag: '×300', absorb: ['blood'] }],
    },
    {
      title: { en: 'Fats take the lymph route', ru: 'Жиры идут лимфатическим путём' },
      caption: {
        en: 'Fats are rebuilt inside the cells and packed, with cholesterol and vitamins A, D, E and K, into droplets called chylomicrons. They are too big for capillaries, so they enter the lacteal and travel in lymph, joining the blood near the neck.',
        ru: 'Жиры заново собираются в клетках и вместе с холестерином и витаминами A, D, E и K упаковываются в капельки — хиломикроны. Для капилляров они слишком крупные, поэтому уходят в млечный сосуд и движутся с лимфой, попадая в кровь у шеи.',
      },
      duration: 14,
      camera: { target: add(VILLUS_AT, [0, 0.75, 0]), dir: [-0.7, 0.2, 1], distance: 3.4 },
      micro: 'villus',
      labels: ['mLacteal', 'mCells'],
      effects: [{ type: 'micro', scene: 'villus', mag: '×300', absorb: ['fat'] }],
    },
    {
      title: { en: 'Back to the big picture', ru: 'Снова общий план' },
      caption: {
        en: 'Over a few hours the small intestine absorbs about 90% of the nutrients in a meal. The blood carrying them gathers in the portal vein and flows to the liver, which is the next tour.',
        ru: 'За несколько часов тонкая кишка всасывает около 90% питательных веществ из еды. Кровь с ними собирается в воротную вену и течёт в печень — об этом следующий тур.',
      },
      duration: 10,
      camera: { target: [-0.1, -0.95, 0.3], dir: [0.15, 0.1, 1], distance: 7.5 },
      systems: ['digestive', 'helpers'],
      show: ['mesentericVeins', 'portalVein', 'splenicVein'],
      focus: ['jejunum', 'mesentericVeins', 'portalVein', 'liver'],
      xray: { liver: 0.45, jejunum: 0.5, ileum: 0.4, stomach: 0.25, colon: 0.15 },
      ghost: 0.15,
      body: 0.6,
      effects: [{ type: 'flow', flow: 'nutrients', count: 160, size: 0.013, speed: 0.35, color: SUGAR, emissive: 0.9 }],
    },
  ],
}

export default tour
