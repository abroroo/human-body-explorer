import { describe, expect, it } from 'vitest'
import { EARLY_PLACENTA_WEEK, FOODS, GLANCE_MAX_WORDS, JOURNEY_STOPS, journeyEnding, stopCaption, stopGlance } from '../content'
import { SUBSTANCE_INFO } from '../shared/substances'
import { fillL10n, MAX_WORDS_PER_SCREEN, wordCount } from '../shared/text'
import { FOOD_IDS, JOURNEY_STOP_IDS, KEY_WEEKS, type Fact, type Food, type Journey, type JourneyStopId, type SubstanceId } from '../shared/types'
import { EFFECTS } from '../tours/effects'
import { flow } from '../tours/flows'
import type { EffectSpec } from '../tours/types'
import { buildMealJourney, journeyFromId, journeyStep, mealJourneyId } from './index'
import { FLOW } from './ids'
import { composeMealJourney, MEAL_PACING, MEAL_SECONDS, paceMeal, STOP_RECIPES, type MealInputs } from './meal'
import { charsIn, READING } from './reading'
import { onRoute, type Ending } from './routes'
import { particlesOf } from './specs'
import { MICRO_SCENE_PARTICLES, PARTICLE_BUDGET } from './tier'

const WEEKS = [4, 8, 11, 12, 20, 24, 33.6, 40]
const LANGS = ['en', 'ru'] as const

const fact = (en: string): Fact => ({ text: { en, ru: `ru ${en}` }, sources: [], needsReview: true })
const food = (journey: SubstanceId[]): Food => ({ ...FOODS.salmon, journey })
/** E's sentence for a stop, filled for a food (the lookup may come back empty for an unknown stop) */
function sentenceFor(id: JourneyStopId, week: number, f: Food) {
  const c = stopCaption(id, week)
  expect(c, id).toBeDefined()
  return fillL10n(c!.text, { fromFood: f.fromFood })
}
const compose = (f: Food, week: number, over: Partial<MealInputs> = {}) =>
  composeMealJourney({ food: f, week, caption: stopCaption, glance: stopGlance, ending: { fact: fact('the ending {fromFood}'), babyPart: 'brain' }, stops: JOURNEY_STOPS, ...over })

/** the steps of one stop */
function stopSteps(j: Journey, id: JourneyStopId) {
  const i = j.stops.findIndex((s) => s.id === id)
  if (i < 0) return []
  const end = i + 1 < j.stops.length ? j.stops[i + 1].step : j.steps.length
  return j.steps.slice(j.stops[i].step, end)
}

const effects = (j: Journey, id: JourneyStopId) => stopSteps(j, id).flatMap((s) => s.effects)
const flowsOn = (j: Journey, id: JourneyStopId, name: string) => effects(j, id).filter((e) => e.type === 'journey:flow' && e.flow === name)
const colours = (es: EffectSpec[]) => es.flatMap((e) => (e.palette as string[] | undefined) ?? [])

/** particles one step can show: its flows, plus the micro scene's own and the villus overlay's (two roads at most) */
function stepParticles(es: EffectSpec[]) {
  let n = 0
  for (const e of es) {
    n += particlesOf(e)
    if (e.type === 'micro') n += MICRO_SCENE_PARTICLES[e.scene as string] ?? 0
    if (e.type === 'journey:villus') n += 2 * 80
  }
  return n
}

function expectValidMeal(j: Journey, f: Food, week: number) {
  const w = Math.round(week)
  expect(j.id).toBe(mealJourneyId(f.id, w))
  expect(j.id).toMatch(/^meal:[a-zA-Z]+:w\d+$/)
  expect(j).toMatchObject({ kind: 'meal', week: w, foodId: f.id })

  // stops in route order, each starting at a real step
  const order = j.stops.map((s) => JOURNEY_STOP_IDS.indexOf(s.id))
  expect(order.every((o, i) => o >= 0 && (i === 0 || o > order[i - 1]))).toBe(true)
  expect(j.stops[0].step).toBe(0)
  j.stops.forEach((s, i) => {
    expect(s.step).toBeLessThan(j.steps.length)
    if (i) expect(s.step).toBeGreaterThan(j.stops[i - 1].step)
  })
  for (const id of ['stomach', 'villi', 'heart', 'uterineArtery', 'placenta', 'cord', 'baby'] as const) expect(j.stops.map((s) => s.id)).toContain(id)

  // 15 to 25 s (spec), no step shorter than its camera flight
  const total = j.steps.reduce((a, s) => a + s.duration, 0)
  expect(total).toBeGreaterThanOrEqual(15)
  expect(total).toBeLessThanOrEqual(25)
  expect(total).toBeCloseTo(MEAL_SECONDS, 5)
  for (const s of j.steps) expect(s.duration).toBeGreaterThanOrEqual(1.4)

  // one idea per screen, in both languages; the stop's own sentence from E (early variant included)
  for (const s of j.steps)
    for (const l of LANGS) {
      expect(s.title[l].length).toBeGreaterThan(0)
      expect(s.caption[l].length).toBeGreaterThan(0)
      expect(s.caption[l]).not.toContain('{fromFood}')
      expect(wordCount(s.title[l]) + wordCount(s.caption[l])).toBeLessThanOrEqual(MAX_WORDS_PER_SCREEN)
    }
  for (const m of j.stops) {
    expect(j.steps[m.step].title).toEqual(JOURNEY_STOPS[m.id].title)
    expect(j.steps[m.step].caption).toEqual(sentenceFor(m.id, w, f))
  }

  // the ending: E's rule, the last step's sentence, on the part the close-up lights
  const e = journeyEnding(f.id, w)
  const last = j.steps[j.steps.length - 1]
  expect(j.ending).toEqual({ text: fillL10n(e.fact.text, { fromFood: f.fromFood }), babyPart: e.babyPart, ...(e.substance ? { substance: e.substance } : {}) })
  expect(last.caption).toEqual(j.ending!.text)
  expect(last.effects.find((x) => x.type === 'anatomy:babyFocus')).toMatchObject({ part: e.babyPart })

  // the placental villus shows the food's own substances (D's effect); while the placenta is still
  // forming, the forming placenta and the trickle reaching it instead
  const placenta = stopSteps(j, 'placenta')
  if (w < EARLY_PLACENTA_WEEK) expect(placenta[0].micro).toBeUndefined()
  else {
    expect(placenta[0].micro).toBe('placenta')
    expect(placenta[0].effects.find((x) => x.type === 'gate:villus')).toMatchObject({ substances: f.journey })
  }

  for (const s of j.steps) {
    // every effect is registered, every flow resolves, the particle budget holds
    for (const x of s.effects) {
      expect(EFFECTS[x.type], x.type).toBeDefined()
      if (typeof x.flow === 'string') expect(flow(x.flow).segs.length).toBeGreaterThan(0)
    }
    expect(stepParticles(s.effects)).toBeLessThanOrEqual(PARTICLE_BUDGET)
    if (typeof s.camera.target !== 'string') for (const x of s.camera.target) expect(Number.isFinite(x)).toBe(true)
    expect(Number.isFinite(s.camera.distance ?? 1)).toBe(true)
  }

  // the legend names the food's substances in their particle colours
  expect(j.legend?.map((l) => l.color)).toEqual(f.journey.map((s) => SUBSTANCE_INFO[s].color))
}

describe('meal journeys: every food at every week', () => {
  for (const id of FOOD_IDS)
    it(`${id} builds a valid journey at weeks ${WEEKS.join(', ')} and every key week`, () => {
      for (const w of [...WEEKS, ...KEY_WEEKS]) expectValidMeal(buildMealJourney(id, w), FOODS[id], w)
    })

  it('builds odd weeks at the nearest week of the scene, and a week that is not a number at the default week', () => {
    expect(buildMealJourney('eggs', 2).id).toBe('meal:eggs:w4')
    expect(buildMealJourney('eggs', 43).id).toBe('meal:eggs:w40')
    expect(buildMealJourney('eggs', Number.NaN).id).toBe('meal:eggs:w20')
  })

  it('is pure: the same food and week give the same journey', () => {
    expect(JSON.stringify(buildMealJourney('lentils', 24))).toBe(JSON.stringify(buildMealJourney('lentils', 24.2)))
  })

  it('carries the week in every pregnancy flow it uses', () => {
    const names = buildMealJourney('yogurt', 32)
      .steps.flatMap((s) => s.effects)
      .map((e) => e.flow)
      .filter((n): n is string => typeof n === 'string' && n.startsWith('preg:') && n !== FLOW.lymph)
    expect(names.length).toBeGreaterThan(0)
    for (const n of names) expect(n).toMatch(/@w32(:|$)/)
  })

  it('rebuilds a journey from its tour id, and rejects ids it does not know', () => {
    expect(journeyFromId('meal:eggs:w20')?.id).toBe('meal:eggs:w20')
    expect(journeyFromId('question:kicks:w36')?.id).toBe('question:kicks:w36')
    for (const bad of ['meal:pizza:w20', 'meal:eggs:w2', 'meal:eggs:w41', 'question:nausea:w20', 'placenta-gate', 'meal:eggs']) expect(journeyFromId(bad)).toBeNull()
  })

  it('still plays when a stop has no sentence', () => {
    const j = compose(FOODS.oats, 24, { caption: (id, w) => (id === 'liver' ? undefined : stopCaption(id, w)) })
    expect(stopSteps(j, 'liver')[0].caption).toEqual({ en: '', ru: '' })
    expect(j.steps.reduce((a, s) => a + s.duration, 0)).toBeCloseTo(MEAL_SECONDS, 5)
  })
})

describe('pacing: glances at the turning points, each with its full reading time (C-018)', () => {
  const read = (t: { en: string; ru: string }) => charsIn(t) / READING.charsPerSecond

  for (const id of FOOD_IDS)
    it(`${id}: 24 s, no step under its floor, every shown glance readable`, () => {
      for (const w of [8, 11, 24, 40]) {
        const j = buildMealJourney(id, w)
        expect(j.steps.reduce((a, s) => a + s.duration, 0)).toBeCloseTo(MEAL_SECONDS, 5)
        for (const s of j.steps) expect(s.duration).toBeGreaterThanOrEqual(Math.min(MEAL_PACING.minStep, MEAL_PACING.endingStep) - 1e-9)
        const shown = j.steps.filter((s) => s.glance)
        expect(shown.length).toBeGreaterThanOrEqual(3)
        expect(shown.length).toBeLessThanOrEqual(7)
        for (const s of shown) expect(s.duration).toBeGreaterThanOrEqual(read(s.glance!) - 0.011)
        // a stop shown by its title alone still has its full sentence for pause or tap
        for (const s of j.steps) expect(s.caption.en.length).toBeGreaterThan(0)
      }
    })

  it("shows the story's turning points first", () => {
    const j = buildMealJourney('salmon', 24)
    const shownStops = j.stops.filter((m) => j.steps[m.step].glance).map((m) => m.id)
    const top = [...j.stops].sort((a, b) => STOP_RECIPES[b.id].glancePriority - STOP_RECIPES[a.id].glancePriority)[0].id
    expect(shownStops).toContain(top)
    expect(shownStops).toEqual(expect.arrayContaining(['placenta', 'villi']))
  })

  it('shows more glances when a food has fewer stops', () => {
    const mixed = compose(food(['dha', 'aminoAcids']), 24)
    const lymphOnly = compose(food(['dha']), 24)
    expect(lymphOnly.steps.length).toBeLessThan(mixed.steps.length)
    expect(lymphOnly.steps.filter((s) => s.glance).length).toBeGreaterThanOrEqual(mixed.steps.filter((s) => s.glance).length)
  })

  it('counts the language with more characters, whichever it is', () => {
    const at = (g: { en: string; ru: string }) => {
      const j = compose(FOODS.oats, 24, { glance: (id, w) => (id === 'placenta' ? g : stopGlance(id, w)) })
      return j.steps[j.stops.find((m) => m.id === 'placenta')!.step].duration
    }
    expect(at({ en: 'x'.repeat(50), ru: 'y' })).toBeCloseTo(at({ en: 'y', ru: 'x'.repeat(50) }), 5)
  })

  describe('paceMeal', () => {
    const line = (n: number) => ({ en: 'x'.repeat(n), ru: 'x' })
    const step = (o: Partial<{ line: { en: string; ru: string }; ending: boolean; share: number; priority: number }> = {}) => ({ ending: false, share: 1, priority: 0, ...o })

    it('raises glances by priority, skips one that does not fit and lets a cheaper one in', () => {
      // floors: 3 x 1.5 + 2 = 6.5; budget 24 -> 17.5 left
      const big = line(15 * 17) // 17 s, costs 15.5
      const huge = line(15 * 30) // 30 s: never fits
      const small = line(15 * 3) // 3 s, costs 1.5
      const r = paceMeal([step({ line: huge, priority: 9 }), step({ line: big, priority: 5 }), step({ line: small, priority: 1 }), step({ ending: true })])
      expect(r.glances).toEqual([undefined, big, small, undefined])
      expect(r.seconds[1]).toBeGreaterThanOrEqual(17)
      expect(r.seconds[2]).toBeGreaterThanOrEqual(3)
      expect(r.seconds.reduce((a, b) => a + b, 0)).toBeCloseTo(MEAL_SECONDS, 5)
    })

    it('shares what is left by the pictures', () => {
      const r = paceMeal([step({ share: 1 }), step({ share: 3 }), step({ ending: true, share: 0 })])
      const left = MEAL_SECONDS - 2 * MEAL_PACING.minStep - MEAL_PACING.endingStep
      expect(r.seconds[0]).toBeCloseTo(MEAL_PACING.minStep + left / 4, 2)
      expect(r.seconds[1]).toBeCloseTo(MEAL_PACING.minStep + (3 * left) / 4, 2)
    })
  })
})

describe('glance lines and the held ending (L-016)', () => {
  it("shows E's own short line, from the same week as the caption, where a glance is shown", () => {
    for (const id of FOOD_IDS)
      for (const w of [8, 11, 12, 24, 40]) {
        const j = buildMealJourney(id, w)
        j.stops.forEach((m) => {
          const step = journeyStep(j, m.step)!
          if (step.role === 'ending') return
          expect(step.role).toBe('stop')
          expect(step.hold).toBeUndefined()
          if (!step.glance) return
          const line = stopGlance(m.id, w)
          expect(step.glance).toEqual(fillL10n(line!, { fromFood: FOODS[id].fromFood }))
          for (const l of LANGS) {
            expect(step.glance[l]).not.toContain('{fromFood}')
            expect(wordCount(step.glance[l])).toBeLessThanOrEqual(GLANCE_MAX_WORDS)
          }
        })
      }
  })

  it('takes the early short line before week 12, where the stop has one', () => {
    const j8 = buildMealJourney('oats', 8)
    const placenta = journeyStep(j8, j8.stops.find((m) => m.id === 'placenta')!.step)!
    expect(placenta.glance).toEqual(fillL10n(stopGlance('placenta', 8)!, { fromFood: FOODS.oats.fromFood }))
    expect(stopGlance('placenta', 8)).not.toEqual(stopGlance('placenta', 24))
  })

  it('shows the title alone while playing when a stop has no short line', () => {
    const j = compose(FOODS.oats, 24, { glance: (id, w) => (id === 'liver' ? undefined : stopGlance(id, w)) })
    expect(journeyStep(j, j.stops.find((m) => m.id === 'liver')!.step)!.glance).toBeUndefined()
  })

  it('ends on the full ending, with no short line, held until dismissed', () => {
    for (const id of FOOD_IDS) {
      const j = buildMealJourney(id, 32)
      const last = journeyStep(j, j.steps.length - 1)!
      expect(last).toMatchObject({ role: 'ending', hold: true, caption: j.ending!.text })
      expect(last.glance).toBeUndefined()
      expect(j.steps.filter((s) => (s as typeof last).hold)).toHaveLength(1)
    }
  })
})

describe('the placenta stop while the placenta is still forming', () => {
  it("shows no villus with things crossing before E's EARLY_PLACENTA_WEEK, only the forming placenta and a trickle", () => {
    for (const w of [8, 11]) {
      const [step] = stopSteps(buildMealJourney('lentils', w), 'placenta')
      expect(w).toBeLessThan(EARLY_PLACENTA_WEEK)
      expect(step.micro).toBeUndefined()
      expect(step.effects.some((e) => e.type === 'gate:villus')).toBe(false)
      expect(step.focus).toEqual(['placenta'])
      const trickle = step.effects.filter((e) => e.flow === FLOW.uterine(w))
      expect(trickle).toHaveLength(2)
      // the same thin trickle as the early uterine-artery stop
      const [uterine] = stopSteps(buildMealJourney('lentils', w), 'uterineArtery')
      expect(trickle).toEqual(uterine.effects.filter((e) => e.flow === FLOW.uterine(w)))
      expect(step.caption).toEqual(fillL10n(stopCaption('placenta', w)!.text, { fromFood: FOODS.lentils.fromFood }))
    }
    const [twelve] = stopSteps(buildMealJourney('lentils', EARLY_PLACENTA_WEEK), 'placenta')
    expect(twelve.micro).toBe('placenta')
    expect(twelve.effects.find((e) => e.type === 'gate:villus')).toMatchObject({ substances: FOODS.lentils.journey })
  })
})

describe('the heart stop', () => {
  it('shows the food leaving the heart through the aorta, with only a little faint blood', () => {
    const heart = stopSteps(buildMealJourney('lentils', 24), 'heart')[0]
    expect(heart.hide).toEqual(expect.arrayContaining(['pulmonaryArteries', 'pulmonaryVeins']))
    const flows = heart.effects.filter((e) => e.type === 'journey:flow')
    expect(flows.every((e) => e.flow === FLOW.outflow)).toBe(true)
    const blood = flows.find((e) => e.color)!
    const food = flows.find((e) => e.palette)!
    expect(Number(blood.count)).toBeLessThanOrEqual(60)
    expect(Number(food.count)).toBeGreaterThan(Number(blood.count))
    expect(Number(food.size)).toBeGreaterThan(Number(blood.size))
    // thin tissue, so it does not tint the food's colours red (choline's pink on the aorta)
    expect(heart.xray!.heart).toBeLessThanOrEqual(0.15)
    expect(heart.xray!.aorta).toBeLessThanOrEqual(0.15)
    expect(Number(food.emissive)).toBeGreaterThan(1)
  })
})

describe('sound', () => {
  it('sounds each stop with a note that climbs, and the ending once with arrive and a vibration', () => {
    for (const j of [buildMealJourney('oats', 20), compose(food(['dha']), 30)]) {
      const cues = j.steps.map((s) => s.effects.filter((e) => e.type === 'journey:cue'))
      for (const c of cues) expect(c.length).toBeLessThanOrEqual(1)
      const stops = j.stops.map((m) => cues[m.step][0])
      expect(stops.map((c) => c.cue)).toEqual(j.stops.map(() => 'stop'))
      const progress = stops.map((c) => Number(c.progress))
      expect(progress[0]).toBe(0)
      expect(progress.at(-1)).toBe(1)
      progress.slice(1).forEach((p, i) => expect(p).toBeGreaterThan(progress[i]))
      // the ending: the last step, and nowhere else
      expect(cues.at(-1)).toEqual([{ type: 'journey:cue', cue: 'arrive', haptic: 'success' }])
      expect(cues.flat().filter((c) => c.cue === 'arrive')).toHaveLength(1)
    }
  })
})

describe('roads out of the gut', () => {
  it('draws lymph substances (fats, DHA, vitamin D) never in the portal vein or the liver', () => {
    for (const id of FOOD_IDS) {
      const j = buildMealJourney(id, 24)
      const lymphColours = onRoute(FOODS[id].journey, 'lymph').map((s) => SUBSTANCE_INFO[s].color)
      for (const stop of ['portal', 'liver'] as const) expect(colours(flowsOn(j, stop, FLOW.portal)).filter((c) => lymphColours.includes(c))).toEqual([])
      expect(effects(j, 'liver').filter((e) => e.flow === FLOW.lymph)).toEqual([])
      // they join the blood at the heart: from there every substance travels together
      expect(colours(flowsOn(j, 'heart', FLOW.outflow))).toEqual(FOODS[id].journey.map((s) => SUBSTANCE_INFO[s].color))
    }
  })

  it('skips the portal and liver stops when every substance takes the lymph', () => {
    const j = compose(food(['dha', 'vitaminD']), 24)
    const ids = j.stops.map((s) => s.id)
    expect(ids).not.toContain('portal')
    expect(ids).not.toContain('liver')
    expect(ids).toContain('villi')
    // up the thoracic duct to the heart, then on from the right atrium
    expect(flowsOn(j, 'heart', FLOW.lymph)).toHaveLength(1)
    expect(colours(flowsOn(j, 'heart', FLOW.outflow))).toEqual([SUBSTANCE_INFO.dha.color, SUBSTANCE_INFO.vitaminD.color])
    expect(effects(j, 'villi').find((e) => e.type === 'journey:villus')).toMatchObject({ substances: ['dha', 'vitaminD'] })
    expect(j.steps.reduce((a, s) => a + s.duration, 0)).toBeCloseTo(MEAL_SECONDS, 5)
  })

  it('splits a mixed food: portal substances through the liver, lymph substances beside it', () => {
    const j = compose(food(['dha', 'aminoAcids']), 24)
    expect(colours(flowsOn(j, 'portal', FLOW.portal))).toEqual([SUBSTANCE_INFO.aminoAcids.color])
    expect(colours(flowsOn(j, 'portal', FLOW.lymph))).toEqual([SUBSTANCE_INFO.dha.color])
    expect(colours(flowsOn(j, 'liver', FLOW.portal))).toEqual([SUBSTANCE_INFO.aminoAcids.color])
    // the lymph road is drawn once, where the roads part
    expect(flowsOn(j, 'heart', FLOW.lymph)).toEqual([])
    // from the heart on, every substance travels together
    expect(colours(flowsOn(j, 'uterineArtery', FLOW.uterine(24)))).toEqual([SUBSTANCE_INFO.dha.color, SUBSTANCE_INFO.aminoAcids.color])
  })

  it('draws no lymph road for a food without fat-soluble substances', () => {
    const j = compose(food(['glucose', 'iron']), 24)
    expect(j.steps.flatMap((s) => s.effects).filter((e) => e.flow === FLOW.lymph || e.type === 'journey:vessels')).toEqual([])
  })
})

describe('early pregnancy', () => {
  const caption = (id: JourneyStopId, week: number) => fact(week < 12 && (id === 'placenta' || id === 'cord') ? `${id} early` : `${id} caption`)
  const sentence = (week: number, id: JourneyStopId) => stopSteps(compose(FOODS.oats, week, { caption }), id)[0].caption.en

  it('asks for the sentence at the journey week, so early variants apply before week 12', () => {
    for (const w of [4, 8, 11, 11.4]) {
      expect(sentence(w, 'placenta')).toBe('placenta early')
      expect(sentence(w, 'cord')).toBe('cord early')
      expect(sentence(w, 'heart')).toBe('heart caption')
    }
    for (const w of [11.6, 12, 24, 40]) expect(sentence(w, 'placenta')).toBe('placenta caption')
  })

  it("uses E's early sentences in the real content", () => {
    const early = buildMealJourney('oats', 8)
    const late = buildMealJourney('oats', 24)
    expect(stopSteps(early, 'placenta')[0].caption).not.toEqual(stopSteps(late, 'placenta')[0].caption)
  })

  it('shows a thinner maternal stream into the placenta before week 12', () => {
    const blood = (w: number) => Number(stopSteps(buildMealJourney('oats', w), 'uterineArtery')[0].effects.find((e) => e.color)!.count)
    expect(blood(8)).toBeLessThan(blood(12))
    expect(blood(12)).toBe(blood(40))
  })
})

describe('the ending', () => {
  const end = (journey: SubstanceId[], ending: Ending) => compose(food(journey), 24, { ending })

  it('closes on the part the ending names, with that substance arriving there', () => {
    const j = end(['dha', 'aminoAcids'], { fact: fact('builds the muscles {fromFood}'), babyPart: 'muscles', substance: 'aminoAcids' })
    expect(j.ending).toEqual({ text: { en: `builds the muscles ${FOODS.salmon.fromFood.en}`, ru: `ru builds the muscles ${FOODS.salmon.fromFood.ru}` }, babyPart: 'muscles', substance: 'aminoAcids' })
    const last = j.steps.at(-1)!
    expect(last.caption).toEqual(j.ending!.text)
    expect(last.effects.find((e) => e.type === 'anatomy:babyFocus')).toEqual({ type: 'anatomy:babyFocus', part: 'muscles', substance: 'aminoAcids' })
    expect(last.effects.find((e) => e.flow === FLOW.baby(24, 'muscles'))).toMatchObject({ palette: [SUBSTANCE_INFO.aminoAcids.color] })
  })

  it('spreads the particles through the baby for the fallback ending, naming no substance', () => {
    const j = end(['caffeine'], { fact: fact('fallback {fromFood}'), babyPart: 'lungs' })
    expect(j.ending).toEqual({ text: { en: `fallback ${FOODS.salmon.fromFood.en}`, ru: `ru fallback ${FOODS.salmon.fromFood.ru}` }, babyPart: 'lungs' })
    const last = j.steps.at(-1)!
    expect(last.effects.find((e) => e.type === 'anatomy:babyFocus')).toEqual({ type: 'anatomy:babyFocus', part: 'lungs' })
    expect(last.effects.some((e) => e.flow === FLOW.baby(24, 'body'))).toBe(true)
    expect(last.effects.some((e) => e.flow === FLOW.baby(24, 'lungs'))).toBe(false)
  })

  it("keeps E's baby sentence on the baby stop before the ending", () => {
    const j = buildMealJourney('yogurt', 32)
    const baby = stopSteps(j, 'baby')
    expect(baby).toHaveLength(2)
    expect(baby[0].caption).toEqual(sentenceFor('baby', 32, FOODS.yogurt))
    expect(baby[1].caption).toEqual(j.ending!.text)
  })
})
