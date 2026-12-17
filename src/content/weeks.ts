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
  'Железо {fromFood} нужно для образования эритроцитов — и у вас, и у малыша.',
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

// NIDDK: the thyroid uses iodine to make thyroid hormone, the baby gets iodine from your diet, and
// thyroid hormones are crucial for the baby's brain and nervous system.
const IODINE_BRAIN = fact(
  "Iodine {fromFood} helps make thyroid hormones, which the baby's brain needs to develop.",
  'Йод {fromFood} нужен для выработки гормонов щитовидной железы, а они необходимы для развития мозга малыша.',
  [SRC.niddkThyroidPregnancy, SRC.mlpIodine],
)

// Choline: ACOG's healthy-eating FAQ, which the independent reviewer opened, says only that it
// "plays a role in your fetus's brain development", so the sentence says no more than that.
const CHOLINE_ROLE = fact(
  "Choline {fromFood} plays a role in the baby's brain development.",
  'Холин {fromFood} играет роль в развитии мозга малыша.',
  [SRC.acogHealthyEating],
  'ACOG healthy-eating FAQ: "Choline plays a role in your fetus\'s brain development" (confirmed by the independent reviewer on 2026-12-17, not opened by the author). It states a role, not a dose recommendation; trials on children\'s outcomes are mixed.',
)

const FALLBACK = fact(
  'Through the cord, what crossed the placenta {fromFood} now reaches the baby.',
  'По пуповине всё, что {fromFood} прошло через плаценту, теперь попадает к малышу.',
  [SRC.nhsWeek14],
)

/** A weight read from ACOG's "Changes during pregnancy" infographic. */
const acog = (grams: number) => ({ grams, source: SRC.acogFetalGrowth })

const weight = (w: KeyWeek, wording: string) =>
  `Weight converted from ACOG "by the end of week ${w}, the fetus ... weighs ${wording}" and rounded; the infographic was confirmed by the independent reviewer on 2026-12-17, not opened by the author. Stays under review because ACOG gives the weight at the end of the week while the NHS length is for the week itself. Length is checked on the NHS page.`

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
          "The baby's nervous system is forming now. Folate {fromFood} helps, and a folic acid tablet is advised at least until week 12.",
          'Сейчас формируется нервная система малыша. Фолаты {fromFood} в этом помогают, а таблетки фолиевой кислоты советуют принимать как минимум до 12-й недели.',
          [SRC.nhsWeek6, SRC.nhsVitamins, SRC.acogHealthyEating],
          'Regional difference: the NHS advises 400 mcg of folic acid "until at least week 12" (week 6 page) or "for the first 12 weeks", adding that longer "will not harm your baby". ACOG says that in pregnancy you need "600 micrograms of folic acid each day", with a prenatal vitamin of at least 400 mcg "during the first 12 weeks" (FAQ confirmed by the independent reviewer on 2026-12-17, not opened by the author). "At least until week 12" holds for both. Also: the NHS says this of folic acid tablets, so saying it of food folate is a simplification, and the neural tube closes early in this band (weeks 4 to 10).',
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
      use('choline', 'brain', CHOLINE_ROLE),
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
      use('choline', 'brain', CHOLINE_ROLE),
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
      use('choline', 'brain', CHOLINE_ROLE),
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
      use('choline', 'brain', CHOLINE_ROLE),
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
          'Костный мозг малыша начинает вырабатывать клетки крови. Железо {fromFood} нужно для образования эритроцитов.',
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
      use('choline', 'brain', CHOLINE_ROLE),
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
          [SRC.mlpFetalDevelopment, SRC.niddkThyroidPregnancy, SRC.mlpIodine],
        ),
      ),
      use('choline', 'brain', CHOLINE_ROLE),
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
      use('choline', 'brain', CHOLINE_ROLE),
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
      use('choline', 'brain', CHOLINE_ROLE),
      use('folate', 'blood', FOLATE_GROWTH),
    ],
    fallbackEnding: FALLBACK,
  },
}
