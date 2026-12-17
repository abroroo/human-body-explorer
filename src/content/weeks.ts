import type { BabyPart, Fact, KeyWeek, NutrientUse, SubstanceId, WeekContent } from '../shared/types'
import { fact, size } from './claims'
import { SRC } from './sources'

/**
 * Content for the eight key weeks. Each key week covers a band (shared/week.ts keyWeekFor:
 * 8 for weeks 4 to 10, 12 for 10 to 14, ... 40 for over 36), so every sentence holds across its
 * whole band.
 *
 * `uses` ends a meal journey: the first substance of the food's journey that has a use this week
 * (lookup.ts journeyEnding). Every week lists a use for each nourishing substance a food carries,
 * so only coffee falls back to `fallbackEnding`, which therefore must stay true for caffeine.
 *
 * Sizes: length from the NHS week page (head to bottom up to week 16, head to heel from week 20,
 * as the NHS measures); weight from ACOG's infographic, which refuses automated fetch.
 */

const use = (substance: SubstanceId, part: BabyPart, text: Fact): NutrientUse => ({ substance, part, fact: text })

// Uses that hold at every key week; week entries below reuse them or give a week-specific line.
const IRON_BLOOD = fact(
  'Iron {fromFood} helps make red blood cells, for you and for the baby.',
  'Железо {fromFood} помогает образовывать эритроциты и вам, и малышу.',
  [SRC.nhsVitamins],
)
const AMINO_CELLS = fact(
  "Amino acids {fromFood} are building blocks for the baby's new cells.",
  'Аминокислоты {fromFood} — строительный материал для новых клеток малыша.',
  [SRC.mlpProtein],
)
const GLUCOSE_GROWTH = fact('Glucose {fromFood} is energy for the baby to grow.', 'Глюкоза {fromFood} даёт малышу энергию для роста.', [SRC.mlpEatingRight])
const CALCIUM_BONES = fact("Calcium {fromFood} helps build the baby's bones.", 'Кальций {fromFood} помогает строить кости малыша.', [SRC.mlpCalcium])
const FOLATE_GROWTH = fact(
  "Folate {fromFood} helps the baby's tissues grow and helps form red blood cells.",
  'Фолаты {fromFood} помогают тканям малыша расти и участвуют в образовании эритроцитов.',
  [SRC.mlpFolate],
)
const DHA_NERVES = fact(
  "Omega-3 fats like the DHA {fromFood} help the baby's nervous system develop.",
  'Омега-3 жиры, например ДГК {fromFood}, помогают развиваться нервной системе малыша.',
  [SRC.nhsFish],
)

const IODINE_NOTE =
  'MedlinePlus and NHS confirm iodine makes thyroid hormones and that the need rises in pregnancy; the link to the baby\'s brain is ACOG\'s, seen only in a search excerpt (acog.org refused fetch, 402).'
const IODINE_BRAIN = fact(
  "Iodine {fromFood} helps make thyroid hormones, which the baby's brain needs to develop.",
  'Йод {fromFood} нужен для выработки гормонов щитовидной железы, а они необходимы для развития мозга малыша.',
  [SRC.mlpIodine, SRC.nhsIodine, SRC.acogNutrition],
  IODINE_NOTE,
)

const CHOLINE_NOTE =
  "ACOG lists choline for the fetus's brain and spinal cord; seen only in a search excerpt (acog.org refused fetch, 402). Trials on children's outcomes are mixed."
const CHOLINE_BRAIN = fact(
  "Choline {fromFood} helps the baby's brain and spinal cord develop.",
  'Холин {fromFood} помогает развиваться головному и спинному мозгу малыша.',
  [SRC.acogNutrition],
  CHOLINE_NOTE,
)

const FALLBACK = fact(
  'Through the cord, what crossed the placenta {fromFood} now reaches the baby.',
  'По пуповине всё, что {fromFood} прошло через плаценту, теперь попадает к малышу.',
  [SRC.nhsWeek14],
)

/** A weight read from ACOG's "Changes during pregnancy" infographic. */
const acog = (grams: number) => ({ grams, source: SRC.acogFetalGrowth })

const weight = (w: KeyWeek, wording: string) =>
  `Weight converted from ACOG "by the end of week ${w}, the fetus ... weighs ${wording}" and rounded; ACOG measures at the end of the week, the NHS during it. The infographic answered 402 to automated fetch, so it was seen only in a search excerpt. Length is checked on the NHS page.`

export const WEEKS: Record<KeyWeek, WeekContent> = {
  8: {
    week: 8,
    babyPart: 'heart',
    baby: fact(
      'In these early weeks the brain, spinal cord and heart take shape, and the heart starts beating in a steady rhythm.',
      'В эти первые недели формируются головной и спинной мозг и сердце, и сердце начинает биться в ровном ритме.',
      [SRC.mlpFetalDevelopment],
    ),
    // No allowed source gives a weight at 8 weeks, so none is shown.
    size: size(8, 1.6, SRC.nhsWeek8, null),
    body: fact(
      'You may feel tired and sick, and need to pee more often as your growing womb presses on your bladder.',
      'Вы можете чувствовать усталость и тошноту, а в туалет хочется чаще: растущая матка давит на мочевой пузырь.',
      [SRC.nhsWeek8],
    ),
    uses: [
      use(
        'folate',
        'spinalCord',
        fact(
          "The baby's nervous system is forming now. Folate {fromFood} helps, and a folic acid tablet is advised until week 12.",
          'Сейчас формируется нервная система малыша. Фолаты {fromFood} в этом помогают, а до 12-й недели советуют ещё и таблетки фолиевой кислоты.',
          [SRC.nhsWeek6, SRC.nhsVitamins],
          'NHS says this of folic acid tablets (help form the nervous system, lower the chance of neural tube defects); saying it of food folate is a simplification. Check timing: the neural tube closes early in this band (weeks 4 to 10).',
        ),
      ),
      use(
        'choline',
        'brain',
        fact(
          'The brain and spinal cord are taking shape. Choline {fromFood} helps them develop.',
          'Сейчас закладываются головной и спинной мозг. Холин {fromFood} помогает им развиваться.',
          [SRC.mlpFetalDevelopment, SRC.acogNutrition],
          CHOLINE_NOTE,
        ),
      ),
      use(
        'aminoAcids',
        'heart',
        fact(
          'The heart and other organs are forming. Amino acids {fromFood} are building blocks for their new cells.',
          'Формируются сердце и другие органы. Аминокислоты {fromFood} — строительный материал для их новых клеток.',
          [SRC.mlpFetalDevelopment, SRC.mlpProtein],
        ),
      ),
      use(
        'calcium',
        'bones',
        fact(
          "Tissue for the baby's spine and bones is forming. Calcium {fromFood} will help harden it into bone.",
          'Формируется ткань будущих позвоночника и костей. Кальций {fromFood} поможет ей стать костью.',
          [SRC.mlpFetalDevelopment, SRC.mlpCalcium],
        ),
      ),
      use('iron', 'blood', IRON_BLOOD),
      use('dha', 'brain', DHA_NERVES),
      use('iodine', 'brain', IODINE_BRAIN),
      use('glucose', 'heart', GLUCOSE_GROWTH),
    ],
    fallbackEnding: FALLBACK,
  },

  12: {
    week: 12,
    babyPart: 'bones',
    baby: fact(
      'The skeleton is starting to harden from soft tissue into bone, and the organs and muscles keep growing.',
      'Скелет начинает превращаться из мягкой ткани в кость, а органы и мышцы продолжают расти.',
      [SRC.nhsWeek12],
    ),
    size: size(12, 5.4, SRC.nhsWeek12, acog(14), weight(12, 'about half an ounce')),
    body: fact(
      'Your waist may be thickening and your breasts growing. As sickness eases, you may start to feel hungrier.',
      'Талия может становиться шире, а грудь — больше. Когда тошнота отступает, часто просыпается аппетит.',
      [SRC.nhsWeek12],
    ),
    uses: [
      use(
        'calcium',
        'bones',
        fact(
          'The skeleton is starting to harden into bone. Calcium {fromFood} helps build it.',
          'Скелет начинает твердеть и превращаться в кость. Кальций {fromFood} помогает его строить.',
          [SRC.nhsWeek12, SRC.mlpCalcium],
        ),
      ),
      use(
        'aminoAcids',
        'muscles',
        fact(
          "The baby's muscles and organs are growing. Amino acids {fromFood} are building blocks for their new cells.",
          'Мышцы и органы малыша растут. Аминокислоты {fromFood} — строительный материал для их новых клеток.',
          [SRC.nhsWeek12, SRC.mlpProtein],
        ),
      ),
      use('folate', 'blood', FOLATE_GROWTH),
      use('iron', 'blood', IRON_BLOOD),
      use('dha', 'brain', DHA_NERVES),
      use('iodine', 'brain', IODINE_BRAIN),
      use('choline', 'brain', CHOLINE_BRAIN),
      use('glucose', 'muscles', GLUCOSE_GROWTH),
    ],
    fallbackEnding: FALLBACK,
  },

  16: {
    week: 16,
    babyPart: 'muscles',
    baby: fact(
      'Bones are getting harder, and the baby has started to move, stretch and make fists, though you may not feel it yet.',
      'Кости становятся твёрже, а малыш уже двигается, потягивается и сжимает кулачки, хотя вы можете этого пока не чувствовать.',
      [SRC.mlpFetalDevelopment, SRC.nhsWeek16, SRC.nhsMovements],
    ),
    size: size(16, 11.6, SRC.nhsWeek16, acog(85), weight(16, 'more than 3 ounces')),
    body: fact(
      'As your womb grows, you may feel aches or pains at the sides of your belly. They are common.',
      'Матка растёт, и по бокам живота могут появляться ноющие боли. Это частое явление.',
      [SRC.nhsWeek16, SRC.nhsWeek20],
    ),
    uses: [
      use(
        'aminoAcids',
        'muscles',
        fact(
          'The baby is starting to move. Amino acids {fromFood} are building blocks for growing muscles.',
          'Малыш начинает двигаться. Аминокислоты {fromFood} — строительный материал для растущих мышц.',
          [SRC.mlpFetalDevelopment, SRC.mlpProtein],
        ),
      ),
      use(
        'calcium',
        'bones',
        fact(
          "The baby's bones are getting harder. Calcium {fromFood} helps build them.",
          'Кости малыша становятся твёрже. Кальций {fromFood} помогает их строить.',
          [SRC.mlpFetalDevelopment, SRC.mlpCalcium],
        ),
      ),
      use('folate', 'blood', FOLATE_GROWTH),
      use('iron', 'blood', IRON_BLOOD),
      use('dha', 'brain', DHA_NERVES),
      use('iodine', 'brain', IODINE_BRAIN),
      use('choline', 'brain', CHOLINE_BRAIN),
      use('glucose', 'muscles', GLUCOSE_GROWTH),
    ],
    fallbackEnding: FALLBACK,
  },

  20: {
    week: 20,
    babyPart: 'brain',
    baby: fact(
      'Around now the baby starts to hear, and is getting more active: kicking, turning, maybe sucking a thumb.',
      'Примерно сейчас малыш начинает слышать и становится активнее: толкается, переворачивается, может сосать палец.',
      [SRC.mlpFetalDevelopment, SRC.nhsWeek20],
    ),
    size: size(20, 25.6, SRC.nhsWeek20, acog(310), weight(20, 'less than 11 ounces')),
    body: fact(
      'You may start to feel a bubbling or fluttering in your belly. That could be the baby moving.',
      'Вы можете почувствовать в животе бульканье или трепетание: возможно, это шевелится малыш.',
      [SRC.nhsWeek20, SRC.nhsMovements],
    ),
    uses: [
      use(
        'dha',
        'brain',
        fact(
          'The baby is starting to hear. Omega-3 fats like the DHA {fromFood} help the nervous system develop.',
          'Малыш начинает слышать. Омега-3 жиры, например ДГК {fromFood}, помогают развиваться нервной системе.',
          [SRC.mlpFetalDevelopment, SRC.nhsFish],
        ),
      ),
      use('iodine', 'brain', IODINE_BRAIN),
      use('choline', 'brain', CHOLINE_BRAIN),
      use('calcium', 'bones', CALCIUM_BONES),
      use('aminoAcids', 'muscles', AMINO_CELLS),
      use('folate', 'blood', FOLATE_GROWTH),
      use('iron', 'blood', IRON_BLOOD),
      use('glucose', 'brain', GLUCOSE_GROWTH),
    ],
    fallbackEnding: FALLBACK,
  },

  24: {
    week: 24,
    babyPart: 'lungs',
    baby: fact(
      'The lungs are growing their airways, bone marrow is starting to make blood cells, and the baby is beginning to store fat.',
      'В лёгких развиваются дыхательные пути, костный мозг начинает вырабатывать клетки крови, а малыш начинает запасать жир.',
      [SRC.mlpFetalDevelopment],
    ),
    size: size(24, 30, SRC.nhsWeek24, acog(680), weight(24, 'about 1½ pounds')),
    body: fact(
      'Aches around your ribs and back are common now. Hormones loosen your ligaments, and the growing baby pushes on your body.',
      'Сейчас часто ноют рёбра и спина: гормоны расслабляют связки, а растущий малыш давит изнутри.',
      [SRC.nhsWeek24],
    ),
    uses: [
      use(
        'iron',
        'blood',
        fact(
          "Bone marrow is starting to make the baby's blood cells. Iron {fromFood} helps make red blood cells.",
          'Костный мозг малыша начинает вырабатывать клетки крови. Железо {fromFood} помогает образовывать эритроциты.',
          [SRC.mlpFetalDevelopment, SRC.nhsVitamins],
        ),
      ),
      use(
        'aminoAcids',
        'lungs',
        fact(
          'The lungs are growing their airways. Amino acids {fromFood} are building blocks for their new cells.',
          'В лёгких развиваются дыхательные пути. Аминокислоты {fromFood} — строительный материал для их новых клеток.',
          [SRC.mlpFetalDevelopment, SRC.mlpProtein],
        ),
      ),
      use('folate', 'blood', FOLATE_GROWTH),
      use('calcium', 'bones', CALCIUM_BONES),
      use('dha', 'brain', DHA_NERVES),
      use('iodine', 'brain', IODINE_BRAIN),
      use('choline', 'brain', CHOLINE_BRAIN),
      use('glucose', 'lungs', GLUCOSE_GROWTH),
    ],
    fallbackEnding: FALLBACK,
  },

  28: {
    week: 28,
    babyPart: 'brain',
    baby: fact(
      'The brain is growing fast, the eyes can open and close, and tiny air sacs are forming in the lungs.',
      'Мозг быстро растёт, глаза уже открываются и закрываются, а в лёгких формируются крошечные альвеолы.',
      [SRC.mlpFetalDevelopment],
    ),
    size: size(28, 37.6, SRC.nhsWeek28, acog(1130), weight(28, 'about 2½ pounds')),
    body: fact(
      'Heartburn is common now, from the growing baby and hormones. Your back is also working harder with the extra weight.',
      'Сейчас часто бывает изжога из-за растущего малыша и гормонов. И спине приходится тяжелее из-за дополнительного веса.',
      [SRC.nhsWeek28],
    ),
    uses: [
      use(
        'dha',
        'brain',
        fact(
          'The brain is growing fast now. Omega-3 fats like the DHA {fromFood} help the nervous system develop.',
          'Мозг сейчас быстро растёт. Омега-3 жиры, например ДГК {fromFood}, помогают развиваться нервной системе.',
          [SRC.mlpFetalDevelopment, SRC.nhsFish],
        ),
      ),
      use(
        'iodine',
        'brain',
        fact(
          'The brain is growing fast. Iodine {fromFood} helps make thyroid hormones, which the brain needs to develop.',
          'Мозг быстро растёт. Йод {fromFood} нужен для выработки гормонов щитовидной железы, а они необходимы для развития мозга.',
          [SRC.mlpFetalDevelopment, SRC.mlpIodine, SRC.nhsIodine, SRC.acogNutrition],
          IODINE_NOTE,
        ),
      ),
      use(
        'choline',
        'brain',
        fact(
          'The brain is growing fast. Choline {fromFood} helps it develop.',
          'Мозг быстро растёт. Холин {fromFood} помогает ему развиваться.',
          [SRC.mlpFetalDevelopment, SRC.acogNutrition],
          CHOLINE_NOTE,
        ),
      ),
      use('calcium', 'bones', CALCIUM_BONES),
      use('aminoAcids', 'muscles', AMINO_CELLS),
      use('folate', 'blood', FOLATE_GROWTH),
      use('iron', 'blood', IRON_BLOOD),
      use('glucose', 'brain', GLUCOSE_GROWTH),
    ],
    fallbackEnding: FALLBACK,
  },

  32: {
    week: 32,
    babyPart: 'bones',
    baby: fact(
      'The baby is growing fast and laying down fat, which helps keep them warm after birth. The bones are formed but still soft.',
      'Малыш быстро растёт и набирает жирок, который поможет ему сохранять тепло после рождения. Кости уже сформированы, но ещё мягкие.',
      [SRC.mlpFetalDevelopment, SRC.nhsWeek32],
    ),
    size: size(32, 42.4, SRC.nhsWeek32, acog(1810), weight(32, 'a little more than 4 pounds')),
    body: fact(
      'You may get short of breath: your womb now takes up so much room that your lungs have less space to expand.',
      'Может появиться одышка: матка занимает так много места, что лёгким трудно расправиться.',
      [SRC.mlpCommonSymptoms],
    ),
    uses: [
      use(
        'calcium',
        'bones',
        fact(
          'The bones are formed but still soft. Calcium {fromFood} helps make them strong.',
          'Кости уже сформированы, но ещё мягкие. Кальций {fromFood} помогает им стать крепкими.',
          [SRC.mlpFetalDevelopment, SRC.mlpCalcium],
        ),
      ),
      use(
        'glucose',
        'fat',
        fact(
          'The baby is growing fast and laying down fat. Glucose {fromFood} is energy for that growth.',
          'Малыш быстро растёт и набирает жирок. Глюкоза {fromFood} даёт энергию для этого роста.',
          [SRC.mlpFetalDevelopment, SRC.mlpEatingRight],
        ),
      ),
      use('iron', 'blood', IRON_BLOOD),
      use('aminoAcids', 'muscles', AMINO_CELLS),
      use('dha', 'brain', DHA_NERVES),
      use('iodine', 'brain', IODINE_BRAIN),
      use('choline', 'brain', CHOLINE_BRAIN),
      use('folate', 'blood', FOLATE_GROWTH),
    ],
    fallbackEnding: FALLBACK,
  },

  40: {
    week: 40,
    babyPart: 'fat',
    baby: fact(
      'The bones and muscles are fully developed. Now the baby is mostly gaining weight, with fat forming under the skin.',
      'Кости и мышцы полностью сформированы. Теперь малыш в основном набирает вес, а под кожей откладывается жир.',
      [SRC.mlpFetalDevelopment],
    ),
    size: size(40, 51.2, SRC.nhsWeek40, acog(3400), weight(40, '7½ to 8 pounds')),
    body: fact(
      'You may be having lots of practice contractions now. They should not be painful.',
      'Сейчас могут часто случаться тренировочные схватки. Они не должны быть болезненными.',
      [SRC.nhsWeek40],
    ),
    uses: [
      use(
        'glucose',
        'fat',
        fact(
          'The baby is mostly gaining weight now. Glucose {fromFood} is energy for that growth.',
          'Сейчас малыш в основном набирает вес. Глюкоза {fromFood} даёт энергию для этого роста.',
          [SRC.mlpFetalDevelopment, SRC.mlpEatingRight],
        ),
      ),
      use('calcium', 'bones', CALCIUM_BONES),
      use('iron', 'blood', IRON_BLOOD),
      use('aminoAcids', 'muscles', AMINO_CELLS),
      use('dha', 'brain', DHA_NERVES),
      use('iodine', 'brain', IODINE_BRAIN),
      use('choline', 'brain', CHOLINE_BRAIN),
      use('folate', 'blood', FOLATE_GROWTH),
    ],
    fallbackEnding: FALLBACK,
  },
}
