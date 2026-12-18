import { line } from '../core/centerlines'
import type { Vec3 } from '../core/types'
import { villusCamera, VILLUS_VIEW } from '../gate'
import { leftHeart } from '../systems/circulatory/routes'
import { fetusBounds, pregnancyLayout } from '../pregnancy/layout'
import { sacAt } from '../pregnancy/pose'
import { SUBSTANCE_INFO } from '../shared/substances'
import { fillL10n } from '../shared/text'
import { JOURNEY_STOP_IDS, type Fact, type Food, type Journey, type JourneyStopId, type L10n, type PregnancyLayout, type StopContent, type SubstanceId } from '../shared/types'
import foodTour from '../tours/data/01-food-journey'
import absorptionTour from '../tours/data/02-absorption'
import portalTour from '../tours/data/03-portal'
import circulationTour from '../tours/data/04-circulation'
import type { EffectSpec, TourStep } from '../tours/types'
import { aorticBifurcationPoint, ensureFlow } from './flows'
import { blend, boxOf, cross, displaced, FLIGHT_SMOOTH, frameBox, frameSphere, organBox, samplePath, sphereOf, unionBoxes } from './framing'
import { JOURNEY_UI } from './i18n'
import { FLOW, journeyWeek, mealJourneyId, type BabyTarget } from './ids'
import { AWAY_FROM_BABY, BLOOD_RICH, HEART_LOOK, LYMPH_COLOR, LYMPH_LABEL, LYMPH_LABEL_AT, PREGNANCY_CONTEXT, VILLUS_CENTRE, VILLUS_MAG } from './look'
import { readSeconds } from './reading'
import { colorsOf, isEarly, onRoute, type Ending } from './routes'
import { adaptEffect, type JourneyCueSpec, type JourneyFlowSpec, type JourneyVesselsSpec, type JourneyVillusSpec } from './specs'

/**
 * The meal journey generator: a food and a week in, a Journey (a Tour with stop markers) out,
 * played by the existing tour engine. Pure: every step, route and caption is a function of the
 * food, the week and E's content. One recipe per JourneyStopId (STOP_RECIPES); a recipe returns
 * null when its stop does not apply to the food (no substance on that road), so adding a food, a
 * substance or a stop is data, not a new code path.
 *
 * Stomach to heart reuse the steps of tours 1 to 4 (camera, organs, engine effects) with the
 * journey's timing, captions and colours; uterine artery to baby are new steps on the pregnancy
 * route (flows.ts), the placental villus is D's scene and the baby close-up B's.
 */

/** Total length of a meal journey at 1x (spec: 15 to 25 s, "a 20-second journey"). */
export const MEAL_SECONDS = 24
/**
 * Pacing of a meal journey within MEAL_SECONDS (C-018). A stop shown by its title alone gets
 * `minStep` (the camera's flight and a beat); the ending, held on screen until dismissed, gets
 * `endingStep`. Glances are then shown stop by stop, most important first (`glancePriority`),
 * each with at least its full reading time (reading.ts), while the budget lasts; what is left is
 * shared by the stops' pictures (`weight`).
 */
export const MEAL_PACING = { minStep: 1.5, endingStep: 2 } as const

/** A step before the journey's words and timing are added; `weight` is its relative share of the time. */
type Draft = Omit<TourStep, 'title' | 'caption' | 'duration'> & { weight?: number }

interface MealContext {
  food: Food
  week: number
  early: boolean
  layout: PregnancyLayout
  /** food.journey, most notable first */
  substances: SubstanceId[]
  /** the ones that leave the gut by the portal vein, and by the lymph */
  portal: SubstanceId[]
  lymph: SubstanceId[]
  ending: Ending
}

interface StopRecipe {
  /** relative share of the time left once the glances are read (split between its steps) */
  weight: number
  /**
   * how much the stop's glance matters to the story (higher first). The turning points come first:
   * the placenta (the bloods never mix), where the food is absorbed, the baby, the heart.
   */
  glancePriority: number
  /** the steps of this stop, or null when it does not apply to this food */
  steps: (c: MealContext) => Draft[] | null
}

// --- reused engine steps (tours 1 to 4 are frozen; indices point at the steps named) -------------

const REUSED = {
  /** tour 1, "Chewing and saliva" */
  chew: foodTour.steps[1],
  /** tour 1, "The stomach churns" */
  stomach: foodTour.steps[4],
  /** tour 3, "The portal vein" */
  portal: portalTour.steps[2],
  /** tour 3, "Into the liver" */
  liver: portalTour.steps[3],
  /** tour 4, "Left heart to the body" */
  heart: circulationTour.steps[4],
}
/** tour 4's heartbeat */
const HEARTBEAT = circulationTour.steps[4].effects.find((e) => e.type === 'pulse')!
/** tour 2's villus close-up ("Sugars and amino acids go into the blood"): the gut-villus framing every journey uses */
const VILLUS_STEP = absorptionTour.steps[4]

/** an engine step as a journey draft: its own words and timing dropped (the real-time clock label too), effects adapted */
function reuse(step: TourStep, week: number, over: Partial<Draft> = {}): Draft {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { title, caption, duration, clock, ...rest } = step
  const draft: Draft = { ...rest, ...over }
  // micro scenes sit at fixed world points; everything else moves with the pregnancy
  draft.camera = { ...(draft.micro ? draft.camera : displaced(draft.camera, week)), smooth: FLIGHT_SMOOTH }
  draft.effects = draft.effects.map(adaptEffect)
  return draft
}

/** a step in the mother's gut or chest: the uterus a faint ghost, the rest of the pregnancy hidden */
const awayFromBaby = (d: Draft): Draft => ({
  ...d,
  hide: [...(d.hide ?? []), ...AWAY_FROM_BABY.hide],
  xray: { ...AWAY_FROM_BABY.xray, ...d.xray },
})

/** particles of the food's substances on a named flow, one colour each */
function substanceFlow(flow: string, subs: SubstanceId[], o: Partial<JourneyFlowSpec> & { perSubstance: number }): JourneyFlowSpec {
  const { perSubstance, ...rest } = o
  return { type: 'journey:flow', flow, palette: colorsOf(subs), count: perSubstance * subs.length, emissive: 0.75, prewarm: true, ...rest }
}

/** the lymph road, drawn as vessels with its substances inside; `named` anchors its label */
function lymphRoad(subs: SubstanceId[], named = true): EffectSpec[] {
  const vessels: JourneyVesselsSpec = { type: 'journey:vessels', flow: FLOW.lymph, color: LYMPH_COLOR, ...(named ? { anchors: { [LYMPH_LABEL]: LYMPH_LABEL_AT } } : {}) }
  return [vessels, substanceFlow(FLOW.lymph, subs, { perSubstance: 45, size: 0.019, speed: 0.42 })]
}

const portalRoad = (subs: SubstanceId[]) => substanceFlow(FLOW.portal, subs, { perSubstance: 110, size: 0.017, speed: 0.4 })

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
/** the viewer's side of the mother (her front, a little from her left and above) and straight up */
const FRONT: Vec3 = [0.3, 0.12, 1]
const UP: Vec3 = [0, 1, 0]

/**
 * The mother's blood (or the food in it) on the uterine route: a stream, or before
 * EARLY_PLACENTA_WEEK, while the placenta's blood supply is still forming, a thin trickle.
 */
function earlyTrickle(c: MealContext, what: 'blood' | 'food'): JourneyFlowSpec {
  const L = c.layout
  const lumen = (L.uterineArteries[0].radiusAt(0.5) + L.uterineArteries[1].radiusAt(0.5)) / 2
  const size = clamp(lumen * 0.55, 0.006, 0.018)
  const scale = c.early ? 0.45 : 1
  const speed = c.early ? 0.5 : 0.85
  return what === 'blood'
    ? { type: 'journey:flow', flow: FLOW.uterine(c.week), color: BLOOD_RICH, geometry: 'disc', count: Math.round(260 * scale), size, speed, emissive: 0.4, prewarm: true, deform: false }
    : substanceFlow(FLOW.uterine(c.week), c.substances, { perSubstance: Math.round(60 * scale), size: size * 1.25, speed, deform: false })
}

// --- one recipe per stop ---------------------------------------------------------------------------

export const STOP_RECIPES: Record<JourneyStopId, StopRecipe> = {
  mouth: {
    weight: 0.8,
    glancePriority: 1,
    // a softer angle than tour 1's side view, so the flight down to the stomach is short and calm
    steps: (c) => [awayFromBaby(reuse(REUSED.chew, c.week, { camera: { ...REUSED.chew.camera, dir: [0.55, 0.22, 1] } }))],
  },

  stomach: {
    weight: 0.95,
    glancePriority: 3,
    steps: (c) => [awayFromBaby(reuse(REUSED.stomach, c.week, { camera: { ...REUSED.stomach.camera, distance: 5.2 } }))],
  },

  villi: {
    weight: 1.25,
    glancePriority: 9,
    steps: (c) => {
      const gut = [...c.portal, ...c.lymph]
      if (!gut.length) return null
      const villus: JourneyVillusSpec = { type: 'journey:villus', substances: gut }
      return [
        reuse(VILLUS_STEP, c.week, {
          camera: { target: VILLUS_CENTRE, ...VILLUS_VIEW },
          // (VILLUS_VIEW is the gate's: one framing rule for both villi, owned by D)
          // the cells, plus the vessel each road enters
          labels: ['mCells', ...(c.portal.length ? ['mCapillaries'] : []), ...(c.lymph.length ? ['mLacteal'] : [])],
          // the engine's villus without its own fixed-colour nutrients; the journey's colours on top
          effects: [{ type: 'micro', scene: 'villus', mag: VILLUS_MAG, absorb: [] }, villus],
        }),
      ]
    },
  },

  portal: {
    weight: 0.85,
    glancePriority: 5,
    steps: (c) => {
      if (!c.portal.length) return null
      return [
        awayFromBaby(
          reuse(REUSED.portal, c.week, {
            camera: { ...REUSED.portal.camera, distance: 3.9 },
            focus: ['portalVein', 'mesentericVeins'],
            labels: ['portalVein', ...(c.lymph.length ? [LYMPH_LABEL] : [])],
            // fats, DHA and vitamin D are not in the portal vein: they take the lymph road beside it
            effects: [portalRoad(c.portal), ...(c.lymph.length ? lymphRoad(c.lymph) : [])],
          }),
        ),
      ]
    },
  },

  liver: {
    weight: 0.8,
    glancePriority: 2,
    steps: (c) => {
      if (!c.portal.length) return null
      return [
        awayFromBaby(
          reuse(REUSED.liver, c.week, {
            camera: { ...REUSED.liver.camera, distance: 4.6 },
            labels: ['liver'],
            effects: [portalRoad(c.portal)],
          }),
        ),
      ]
    },
  },

  heart: {
    weight: 0.95,
    glancePriority: 7,
    steps: (c) => {
      // one idea (E's sentence): the heart pumps this blood out through the aorta. Framed on the
      // whole heart and the aortic arch above it, in the mother's body (reuse displaces the target)
      const box = unionBoxes([organBox('heart')!, boxOf([...samplePath(leftHeart()), ...samplePath(line('aortaToRightIliac').slice(0, 0.28))])])
      // the lymph road is drawn where the two roads part (the portal stop); a food with no portal
      // substance shows it here, arriving at the heart
      const lymphHere = c.lymph.length > 0 && c.portal.length === 0
      return [
        awayFromBaby(
          reuse(REUSED.heart, c.week, {
            camera: frameBox(box, [0.55, 0.15, 1], 0.86),
            systems: ['circulatory'],
            hide: ['spleen', 'pulmonaryArteries', 'pulmonaryVeins', 'portalVein', 'mesentericVeins', 'splenicVein', 'hepaticVeins', 'gutArteries', 'renalVessels'],
            focus: ['heart', 'aorta'],
            xray: { ...HEART_LOOK.tissue },
            ghost: 0.05,
            labels: ['heart', 'aorta'],
            effects: [
              // a little faint blood carries the food's colours, which lead
              { type: 'journey:flow', flow: FLOW.outflow, color: BLOOD_RICH, geometry: 'disc', speed: 0.6, prewarm: true, ...HEART_LOOK.blood } satisfies JourneyFlowSpec,
              substanceFlow(FLOW.outflow, c.substances, { speed: 0.6, ...HEART_LOOK.food }),
              ...(lymphHere ? lymphRoad(c.lymph, false) : []),
              HEARTBEAT,
            ],
          }),
        ),
      ]
    },
  },

  uterineArtery: {
    weight: 1.05,
    glancePriority: 6,
    steps: (c) => {
      const L = c.layout
      // the whole uterus with both arteries, from where the aorta parts to where the legs' arteries
      // go on (most of the blood): the uterine arteries read as one branch among several
      const { center: uc, radii } = L.uterus
      const uterus: Vec3[] = [0, 1, 2].flatMap((a) => [-1, 1].map((sg) => uc.map((v, i) => v + (i === a ? sg * radii[i] : 0)) as Vec3))
      const legs = ['aortaToRightIliac', 'aortaToLeftIliac'].map((n) => samplePath(line(n), 1)[1])
      const view = sphereOf([...uterus, ...samplePath(L.uterineArteries[0]), ...samplePath(L.uterineArteries[1]), aorticBifurcationPoint(), ...legs])
      return [
        {
          camera: frameSphere(view, FRONT, 0.92),
          systems: ['circulatory'],
          show: ['kidneys'],
          hide: ['heart', 'spleen', 'pulmonaryArteries', 'pulmonaryVeins', 'portalVein', 'mesentericVeins', 'splenicVein', 'hepaticVeins', ...PREGNANCY_CONTEXT],
          focus: ['aorta', 'uterineArteries', 'placenta'],
          // the aorta's other branches stay faint: the uterine arteries are one branch among several
          xray: { venaCava: 0.15, gutArteries: 0.22, renalVessels: 0.22, kidneys: 0.14, uterus: 0.2, fetus: 0.3, cord: 0.3 },
          ghost: 0.12,
          body: 0.3,
          labels: ['uterineArteries', 'placenta'],
          effects: [earlyTrickle(c, 'blood'), earlyTrickle(c, 'food')],
        },
      ]
    },
  },

  placenta: {
    weight: 1.3,
    glancePriority: 10,
    steps: (c) => {
      if (c.early) {
        // before EARLY_PLACENTA_WEEK the placenta is still forming (E's early sentence): no villus
        // with things crossing, only B's early scene (the small forming placenta disc on the
        // womb's wall, the sac with the embryo) and the thin maternal trickle reaching it, so the
        // picture says what the sentence says and nothing more
        const L = c.layout
        const sacCentre: Vec3 = [0, 0, 0]
        const sac = sacAt(c.week, sacCentre)
        const B = fetusBounds(c.week)
        const around = (p: Vec3, r: number): Vec3[] => [0, 1, 2].flatMap((a) => [-1, 1].map((sg) => p.map((v, i) => v + (i === a ? sg * r : 0)) as Vec3))
        const view = sphereOf([
          ...around(L.placenta.center, L.placenta.radius),
          ...(sac.fade > 0.01 ? around(sacCentre, sac.r) : []),
          ...around(B.center, B.radius),
        ])
        return [
          {
            camera: frameSphere(view, blend([FRONT, 1], [L.placenta.normal, -0.4], [UP, 0.3]), 0.95),
            systems: ['circulatory'],
            hide: ['heart', 'spleen', 'pulmonaryArteries', 'pulmonaryVeins', 'portalVein', 'mesentericVeins', 'splenicVein', 'hepaticVeins', ...PREGNANCY_CONTEXT],
            focus: ['placenta'],
            xray: { uterus: 0.18, uterineArteries: 0.5, fetus: 0.3, cord: 0.3, aorta: 0.3, venaCava: 0.12 },
            ghost: 0.05,
            body: 0.12,
            labels: ['placenta'],
            effects: [earlyTrickle(c, 'blood'), earlyTrickle(c, 'food')],
          },
        ]
      }
      return [
        {
          // D owns the shared villus framing: the placental villus from its centre, like the gut villus
          camera: { ...villusCamera(c.week), smooth: FLIGHT_SMOOTH },
          micro: 'placenta',
          effects: [{ type: 'gate:villus', substances: c.substances, mag: VILLUS_MAG }],
        },
      ]
    },
  },

  cord: {
    weight: 0.95,
    glancePriority: 4,
    steps: (c) => {
      const L = c.layout
      // the cord across the frame from the placenta's disc to the baby's belly, seen from the front
      // and from the side of the placenta's face, so the baby does not stand in front of it
      let side = cross(L.placenta.normal, [0, 1, 0])
      if (side[0] * FRONT[0] + side[2] * FRONT[2] < 0) side = [-side[0], -side[1], -side[2]]
      const view = sphereOf([...samplePath(L.cord), L.placenta.center, L.fetus.umbilicus])
      const size = clamp(L.cord.radiusAt(0.5) * 0.5, 0.004, 0.016)
      return [
        {
          camera: frameSphere(view, blend([FRONT, 1], [side, 0.8], [UP, 0.3]), 0.95),
          hide: ['uterineArteries', ...PREGNANCY_CONTEXT],
          focus: ['cord', 'placenta'],
          xray: { uterus: 0.12, placenta: 0.45, fetus: 0.25 },
          ghost: 0.05,
          body: 0.12,
          labels: ['cord', 'placenta'],
          effects: [substanceFlow(FLOW.cord(c.week), c.substances, { perSubstance: 60, size, speed: 0.45, deform: false })],
        },
      ]
    },
  },

  baby: {
    weight: 2.6,
    glancePriority: 8,
    steps: (c) => {
      const L = c.layout
      const size = clamp(L.fetus.length * 0.007, 0.003, 0.012)
      // B's bounds hold the whole curled baby. Seen from its face's side and a little from above,
      // drawn somewhat toward the mother's front: the face alone can point at her back (early) or
      // her ribs (late), where the placenta or her organs would stand between
      const B = fetusBounds(c.week)
      const whole = frameSphere({ center: B.center, radius: B.radius }, blend([B.face, 1], [FRONT, 0.6], [UP, 0.3]))
      // the ending closes on the part the baby is building, with the blood's way to it in frame
      // (the umbilicus, the baby's heart, the part), seen from the front and the part's side
      const part = L.fetus.parts[c.ending.babyPart]
      const way = sphereOf([L.fetus.umbilicus, L.fetus.parts.heart, part], B.radius * 0.2)
      const toPart: Vec3 = [part[0] - B.center[0], part[1] - B.center[1], part[2] - B.center[2]]
      // from the front and the part's own side, so the part faces the camera
      const closeDir = blend([FRONT, 1], [toPart, 0.8], [B.face, 0.5], [UP, 0.15])
      const close = c.ending.substance
        ? frameSphere({ center: way.center, radius: Math.max(B.radius * 0.65, way.radius) }, closeDir)
        : // the fallback ending names no substance: the particles spread through the whole baby
          frameSphere({ center: B.center, radius: B.radius * 0.85 }, closeDir, 0.92)
      const target: BabyTarget = c.ending.substance ? c.ending.babyPart : 'body'
      const arriving = c.ending.substance ? [c.ending.substance] : c.substances
      const inside: Draft = {
        camera: whole,
        ghost: 0.05,
        hide: ['uterineArteries', ...PREGNANCY_CONTEXT],
        focus: ['fetus'],
        xray: { uterus: 0.1, placenta: 0.2, cord: 0.6 },
        body: 0.08,
        labels: [],
        effects: [],
      }
      const cord = substanceFlow(FLOW.cord(c.week), c.substances, { perSubstance: 30, size, speed: 0.45, deform: false })
      return [
        // E's sentence for the stop: the baby's own blood carries it through the body
        { ...inside, weight: 1, effects: [cord, substanceFlow(FLOW.baby(c.week, 'body'), c.substances, { perSubstance: 60, size, speed: 0.4, deform: false })] },
        // the ending (last step): close on the part, lit by B's babyFocus
        {
          ...inside,
          weight: 1.6,
          camera: close,
          effects: [
            { type: 'anatomy:babyFocus', part: c.ending.babyPart, ...(c.ending.substance ? { substance: c.ending.substance } : {}) },
            cord,
            substanceFlow(FLOW.baby(c.week, target), arriving, { perSubstance: 70, size, speed: 0.35, deform: false }),
          ],
        },
      ]
    },
  },
}

// --- the generator ------------------------------------------------------------------------------

export interface MealInputs {
  food: Food
  /** any week; the journey is built for journeyWeek(week) */
  week: number
  /** E's sentence for a stop at a week (content: stopCaption); undefined when the content has none */
  caption: (id: JourneyStopId, week: number) => Fact | undefined
  /** E's short line for a stop at the same week, shown while playing (content: stopGlance) */
  glance: (id: JourneyStopId, week: number) => L10n | undefined
  /** E's ending for this food and week (content: journeyEnding) */
  ending: Ending
  /** stop titles (content: JOURNEY_STOPS) */
  stops: Record<JourneyStopId, Pick<StopContent, 'title'>>
}

const EMPTY: L10n = { en: '', ru: '' }

/** Pure: a meal journey from data. buildMealJourney() feeds it E's content and lookups. */
export function composeMealJourney({ food, week: rawWeek, caption, glance, ending, stops }: MealInputs): Journey {
  const week = journeyWeek(rawWeek)
  const substances = [...food.journey]
  const ctx: MealContext = {
    food,
    week,
    early: isEarly(week),
    layout: pregnancyLayout(week),
    substances,
    portal: onRoute(substances, 'portal'),
    lymph: onRoute(substances, 'lymph'),
    ending,
  }
  const fill = (f: Fact | undefined) => (f ? fillL10n(f.text, { fromFood: food.fromFood }) : EMPTY)
  const endingText = fill(ending.fact)

  // the stops that apply, each with its steps, its sentence and its short line (the same week for both)
  const planned = JOURNEY_STOP_IDS.flatMap((id) => {
    const drafts = STOP_RECIPES[id].steps(ctx)
    const line = glance(id, week)
    return drafts?.length ? [{ id, drafts, sentence: fill(caption(id, week)), glance: line && fillL10n(line, { fromFood: food.fromFood }) }] : []
  })
  const drafts = planned.flatMap((p, i) =>
    p.drafts.map((d, k) => {
      // the ending is the last step's sentence (BUILD_PLAN 5.6), in full and held: it has no glance
      const ending = i === planned.length - 1 && k === p.drafts.length - 1
      const recipe = STOP_RECIPES[p.id]
      const share = ((d.weight ?? 1) * recipe.weight) / p.drafts.reduce((a, x) => a + (x.weight ?? 1), 0)
      // a stop's glance belongs to its first step (the baby stop's second step is the ending)
      const line = k === 0 && !ending ? p.glance : undefined
      return { stop: p.id, first: k === 0, draft: d, text: ending ? endingText : p.sentence, line, ending, share, priority: recipe.glancePriority }
    }),
  )
  const time = paceMeal(drafts)

  const markers: Journey['stops'] = []
  const lastStop = planned.length - 1
  const steps: TourStep[] = drafts.map(({ stop, first, draft, text, ending: isEnding }, i) => {
    if (first) markers.push({ id: stop, step: i })
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { weight: _w, ...step } = draft
    // sound (F): each stop a note that climbs along the journey; the ending arrives
    const cue: JourneyCueSpec | null =
      i === drafts.length - 1
        ? { type: 'journey:cue', cue: 'arrive', haptic: 'success' }
        : first
          ? { type: 'journey:cue', cue: 'stop', progress: lastStop > 0 ? round((markers.length - 1) / lastStop) : 0 }
          : null
    const shown = time.glances[i]
    return {
      ...step,
      title: stops[stop].title,
      caption: text,
      role: isEnding ? 'ending' : 'stop',
      // the glance only where it is shown while playing; elsewhere the title alone, and the caption on pause or tap
      ...(shown ? { glance: shown } : {}),
      ...(isEnding ? { hold: true as const } : {}),
      duration: time.seconds[i],
      effects: cue ? [...step.effects, cue] : step.effects,
    }
  })

  for (const s of steps) for (const e of s.effects) if (typeof e.flow === 'string') ensureFlow(e.flow)

  return {
    id: mealJourneyId(food.id, week),
    kind: 'meal',
    week,
    foodId: food.id,
    icon: food.emoji,
    title: food.name,
    summary: JOURNEY_UI.mealJourney,
    legend: substances.map((s) => ({ color: SUBSTANCE_INFO[s].color, label: SUBSTANCE_INFO[s].name })),
    stops: markers,
    ending: { text: endingText, babyPart: ending.babyPart, ...(ending.substance ? { substance: ending.substance } : {}) },
    steps,
  }
}

const round = (s: number) => Math.round(s * 100) / 100

/** what pacing needs to know about one step */
interface PacedStep {
  /** the stop's glance this step may show while playing */
  line?: L10n
  ending: boolean
  /** the step's share of its pictures (recipe weight) */
  share: number
  priority: number
}

/**
 * Pure: each step's seconds and the glance it shows while playing, within MEAL_SECONDS (C-018).
 * Every step starts at its floor; glances are added greedily by priority (then route order), each
 * raised to its full reading time if the budget allows, a glance that does not fit is skipped so a
 * cheaper, less important one may still fit; the time left goes to the pictures by weight.
 */
export function paceMeal(steps: readonly PacedStep[]): { seconds: number[]; glances: (L10n | undefined)[] } {
  const seconds: number[] = steps.map((s) => (s.ending ? MEAL_PACING.endingStep : MEAL_PACING.minStep))
  const glances: (L10n | undefined)[] = steps.map(() => undefined)
  let left = MEAL_SECONDS - seconds.reduce((a, b) => a + b, 0)
  const order = steps.map((s, i) => ({ s, i })).filter(({ s }) => s.line).sort((a, b) => b.s.priority - a.s.priority || a.i - b.i)
  for (const { s, i } of order) {
    const need = Math.max(seconds[i], readSeconds(s.line))
    if (need - seconds[i] > left + 1e-9) continue
    left -= need - seconds[i]
    seconds[i] = need
    glances[i] = s.line
  }
  // the rest of the budget (negative only if even the floors do not fit) goes to the pictures
  const shares = steps.reduce((a, s) => a + s.share, 0)
  const out = seconds.map((t, i) => round(left > 0 ? t + (left * steps[i].share) / shares : (t * MEAL_SECONDS) / (MEAL_SECONDS - left)))
  // rounding goes to the ending, the last step
  out[out.length - 1] = round(out[out.length - 1] + MEAL_SECONDS - out.reduce((a, b) => a + b, 0))
  return { seconds: out, glances }
}
