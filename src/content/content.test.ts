import { describe, expect, it } from 'vitest'
import { SUBSTANCE_INFO } from '../shared/substances'
import { fillTemplate, MAX_WORDS_PER_SCREEN, wordCount } from '../shared/text'
import { DEFAULT_WEEK, keyWeekFor, WEEK_MAX, WEEK_MIN } from '../shared/week'
import {
  BABY_PARTS,
  BODY_REGIONS,
  FOOD_IDS,
  GATE_SUBSTANCES,
  JOURNEY_STOP_IDS,
  KEY_WEEKS,
  MATERNAL_ORGAN_IDS,
  PREGNANCY_PART_IDS,
  QUESTION_IDS,
  SUBSTANCE_IDS,
  type BodyRegion,
  type FoodId,
  type JourneyStopId,
  type L10n,
  type Lang,
  type SourceOrg,
  type SubstanceId,
} from '../shared/types'
import {
  EARLY_PLACENTA_WEEK,
  FOODS,
  GATE_FACTS,
  GLANCE_MAX_WORDS,
  journeyEnding,
  JOURNEY_STOPS,
  QUESTIONS,
  questionsForRegion,
  reviewItems,
  SAFETY,
  SCENE_FACT_IDS,
  SCENE_FACTS,
  sceneFactAt,
  type SceneFactId,
  stopCaption,
  stopGlance,
  weekContent,
  WEEKS,
} from '.'
import { allClaims } from './lookup'
import { SOURCE_CHECK } from './sources'

const LANGS: Lang[] = ['en', 'ru']
const ALLOWED_ORGS: SourceOrg[] = ['ACOG', 'NHS', 'WHO', 'NIH', 'other']
const TOKEN = /\{(\w+)\}/g
const foods = Object.values(FOODS)
const weeks = Object.values(WEEKS)

/** Words on screen in the worst case: the template filled with the longest food phrase. */
const words = (text: L10n, lang: Lang) => Math.max(wordCount(text[lang]), ...foods.map((f) => wordCount(fillTemplate(text, lang, { fromFood: f.fromFood }))))
const maxWords = (text: L10n) => Math.max(...LANGS.map((l) => words(text, l)))
const screenWords = (...parts: L10n[]) => Math.max(...LANGS.map((l) => parts.reduce((n, p) => n + words(p, l), 0)))

const isL10n = (v: unknown): v is L10n =>
  typeof v === 'object' && v !== null && Object.keys(v).sort().join() === 'en,ru' && typeof (v as L10n).en === 'string'

/** Every L10n in the content with its path, e.g. 'stops.villi.caption.text'. */
function allText(): { path: string; text: L10n }[] {
  const out: { path: string; text: L10n }[] = []
  const walk = (v: unknown, path: string) => {
    if (isL10n(v)) out.push({ path, text: v })
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}.${i}`))
    else if (typeof v === 'object' && v !== null) for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`)
  }
  const tables = { foods: FOODS, weeks: WEEKS, questions: QUESTIONS, stops: JOURNEY_STOPS, gate: GATE_FACTS, safety: SAFETY, sceneFacts: SCENE_FACTS }
  for (const [name, table] of Object.entries(tables)) walk(table, name)
  return out
}

/** Where {fromFood} may appear: sentences said while a particular food travels. */
const TEMPLATED = [/^stops\.\w+\.(caption|early)\.text$/, /^stops\.\w+\.(glance|earlyGlance)$/, /^weeks\.\d+\.uses\.\d+\.fact\.text$/, /^weeks\.\d+\.fallbackEnding\.text$/]

describe('ids', () => {
  it('has all 12 foods, 8 weeks, 5 questions, 10 stops, 6 gate substances and every scene fact', () => {
    expect(Object.keys(FOODS).sort()).toEqual([...FOOD_IDS].sort())
    expect(Object.keys(WEEKS).map(Number)).toEqual([...KEY_WEEKS])
    expect(Object.keys(QUESTIONS).sort()).toEqual([...QUESTION_IDS].sort())
    expect(Object.keys(JOURNEY_STOPS).sort()).toEqual([...JOURNEY_STOP_IDS].sort())
    expect(Object.keys(GATE_FACTS).sort()).toEqual([...GATE_SUBSTANCES].sort())
    expect(Object.keys(SCENE_FACTS).sort()).toEqual([...SCENE_FACT_IDS].sort())
  })

  it('stores each entry under its own id', () => {
    for (const [k, v] of Object.entries(FOODS)) expect(v.id).toBe(k)
    for (const [k, v] of Object.entries(WEEKS)) expect(v.week).toBe(Number(k))
    for (const [k, v] of Object.entries(QUESTIONS)) expect(v.id).toBe(k)
    for (const [k, v] of Object.entries(JOURNEY_STOPS)) expect(v.id).toBe(k)
    for (const [k, v] of Object.entries(GATE_FACTS)) expect(v.substance).toBe(k)
    for (const [k, v] of Object.entries(SCENE_FACTS)) expect(v.id).toBe(k)
  })
})

describe('text', () => {
  const texts = allText()

  it('is written in both languages, with no stub left', () => {
    expect(texts.length).toBeGreaterThan(100)
    for (const { path, text } of texts)
      for (const lang of LANGS) {
        expect(text[lang].trim(), `${path}.${lang}`).not.toBe('')
        expect(text[lang], `${path}.${lang}`).not.toMatch(/\[stub\]/i)
      }
  })

  it('uses {fromFood} as the only token, in both languages alike, and only where a food travels', () => {
    for (const { path, text } of texts) {
      const tokens = LANGS.map((l) => [...text[l].matchAll(TOKEN)].map((m) => m[1]))
      for (const t of tokens.flat()) expect(t, path).toBe('fromFood')
      expect(tokens[0].length, path).toBe(tokens[1].length)
      if (tokens[0].length > 0) expect(TEMPLATED.some((re) => re.test(path)), `${path} may not hold a token`).toBe(true)
    }
  })

  it('holds stop captions and question beats to 25 words', () => {
    for (const s of Object.values(JOURNEY_STOPS))
      for (const f of [s.caption, s.early]) {
        if (!f) continue
        expect(maxWords(f.text), s.id).toBeLessThanOrEqual(25)
        expect(screenWords(s.title, f.text), s.id).toBeLessThanOrEqual(MAX_WORDS_PER_SCREEN)
      }
    for (const q of Object.values(QUESTIONS))
      for (const b of q.beats) {
        expect(maxWords(b.text), q.id).toBeLessThanOrEqual(25)
        expect(screenWords(q.label, b.text), q.id).toBeLessThanOrEqual(MAX_WORDS_PER_SCREEN)
      }
  })

  it('gives every stop a glance of at most 8 words, and an early glance wherever there is an early caption', () => {
    for (const s of Object.values(JOURNEY_STOPS)) {
      expect(s.glance, s.id).toBeDefined()
      expect(!!s.earlyGlance, s.id).toBe(!!s.early)
      for (const g of [s.glance, s.earlyGlance]) {
        if (!g) continue
        for (const lang of LANGS) expect(g[lang].trim(), `${s.id}.${lang}`).not.toBe('')
        expect(maxWords(g), s.id).toBeLessThanOrEqual(GLANCE_MAX_WORDS)
      }
    }
  })

  it('holds baby, body, uses, endings, gate captions, notes and calls to 30 words', () => {
    for (const w of weeks) {
      for (const f of [w.baby, w.body, w.fallbackEnding, ...w.uses.map((u) => u.fact)]) expect(maxWords(f.text), `week ${w.week}`).toBeLessThanOrEqual(30)
      for (const u of w.uses) expect(screenWords(JOURNEY_STOPS.baby.title, u.fact.text), `week ${w.week} ${u.substance}`).toBeLessThanOrEqual(MAX_WORDS_PER_SCREEN)
    }
    for (const g of Object.values(GATE_FACTS)) {
      expect(maxWords(g.caption.text), g.substance).toBeLessThanOrEqual(30)
      expect(screenWords(SUBSTANCE_INFO[g.substance].name, g.caption.text), g.substance).toBeLessThanOrEqual(MAX_WORDS_PER_SCREEN)
    }
    for (const f of foods)
      if (f.note) {
        expect(maxWords(f.note.text), f.id).toBeLessThanOrEqual(30)
        expect(screenWords(f.name, f.note.text), f.id).toBeLessThanOrEqual(MAX_WORDS_PER_SCREEN)
      }
    for (const q of Object.values(QUESTIONS))
      if (q.whenToCall) {
        expect(maxWords(q.whenToCall.text), q.id).toBeLessThanOrEqual(30)
        expect(screenWords(q.label, q.whenToCall.text), q.id).toBeLessThanOrEqual(MAX_WORDS_PER_SCREEN)
      }
    for (const s of Object.values(SCENE_FACTS)) expect(maxWords(s.fact.text), s.id).toBeLessThanOrEqual(30)
  })

  it('fits the urgent message and every red flag on one screen', () => {
    expect(screenWords(SAFETY.urgentMessage, ...SAFETY.redFlags.map((r) => r.label))).toBeLessThanOrEqual(MAX_WORDS_PER_SCREEN)
  })
})

describe('sources', () => {
  const claims = allClaims()

  it('cites an allowed organisation by exact https page for every claim', () => {
    expect(claims.length).toBeGreaterThan(80)
    for (const { path, claim } of claims) {
      const sources = claim.sources ?? (claim.source ? [claim.source] : [])
      expect(sources.length, path).toBeGreaterThan(0)
      for (const s of sources) {
        expect(ALLOWED_ORGS, path).toContain(s.org)
        expect(new URL(s.url).protocol, path).toBe('https:')
        expect(s.title.trim(), path).not.toBe('')
        expect(SOURCE_CHECK[s.url], `${path}: ${s.url} is not in the source catalogue`).toBeDefined()
      }
    }
  })

  it('marks a claim for review exactly when it carries a note, and always when a source was not opened or is "other"', () => {
    for (const { path, claim } of claims) {
      const sources = claim.sources ?? (claim.source ? [claim.source] : [])
      expect(claim.needsReview, path).toBe(!!claim.reviewNote?.trim())
      if (sources.some((s) => s.org === 'other' || SOURCE_CHECK[s.url] !== 'opened')) expect(claim.needsReview, `${path} cites an unopened or "other" source`).toBe(true)
    }
  })

  it('backs the safety sheet with opened pages', () => {
    expect(SAFETY.sources.length).toBeGreaterThan(0)
    for (const s of SAFETY.sources) expect(SOURCE_CHECK[s.url]).toBe('opened')
  })

  it('lists every claim under review once, with its reason', () => {
    const items = reviewItems()
    const distinct = new Set(claims.filter((c) => c.claim.needsReview).map((c) => c.claim))
    expect(items).toHaveLength(distinct.size)
    for (const item of items) {
      expect(item.note.trim(), item.path).not.toBe('')
      expect(item.sources.length, item.path).toBeGreaterThan(0)
    }
  })
})

describe('foods', () => {
  it('shows 1 to 3 distinct known substances per journey', () => {
    for (const f of foods) {
      expect(f.journey.length, f.id).toBeGreaterThanOrEqual(1)
      expect(f.journey.length, f.id).toBeLessThanOrEqual(3)
      expect(new Set(f.journey).size, f.id).toBe(f.journey.length)
      for (const s of f.journey) expect(SUBSTANCE_IDS, f.id).toContain(s)
    }
  })

  it('gives a real serving and positive, distinct amounts', () => {
    for (const f of foods) {
      expect(f.serving.grams, f.id).toBeGreaterThan(0)
      expect(f.emoji, f.id).not.toBe('')
      expect(new Set(f.components.map((c) => c.substance)).size, f.id).toBe(f.components.length)
      for (const c of f.components) {
        expect(c.amount, `${f.id} ${c.substance}`).toBeGreaterThan(0)
        expect(['g', 'mg', 'mcg']).toContain(c.unit)
      }
    }
  })
})

describe('weeks', () => {
  const journeySubstances = new Set<SubstanceId>(foods.flatMap((f) => f.journey))

  it('puts only substances some food carries to use, once per week, on known baby parts', () => {
    for (const w of weeks) {
      expect(BABY_PARTS, `week ${w.week}`).toContain(w.babyPart)
      expect(new Set(w.uses.map((u) => u.substance)).size, `week ${w.week}`).toBe(w.uses.length)
      for (const u of w.uses) {
        expect(journeySubstances.has(u.substance), `week ${w.week} ${u.substance}`).toBe(true)
        expect(BABY_PARTS).toContain(u.part)
      }
    }
  })

  it('ends every journey on a week-specific use, except a food that carries nothing the baby builds with', () => {
    const used = new Set(weeks.flatMap((w) => w.uses.map((u) => u.substance)))
    for (const f of foods)
      for (const k of KEY_WEEKS) {
        const ending = journeyEnding(f.id, k)
        if (f.journey.some((s) => used.has(s))) expect(ending.substance, `${f.id} at ${k}`).toBeDefined()
        else expect(ending.fact, `${f.id} at ${k}`).toBe(WEEKS[k].fallbackEnding)
      }
  })

  it('grows in size and measures as the NHS does', () => {
    let last = 0
    let lastWeight = 0
    for (const w of weeks) {
      expect(w.size.lengthCm, `week ${w.week}`).toBeGreaterThan(last)
      last = w.size.lengthCm
      expect(w.size.measure).toBe(w.week < 20 ? 'crownRump' : 'crownHeel')
      const weight = w.size.weightG
      expect(w.size.sources?.[0], `week ${w.week}`).toBe(w.size.source)
      if (weight !== null) {
        expect(weight, `week ${w.week}`).toBeGreaterThan(lastWeight)
        expect(w.size.sources!.length, `week ${w.week}: the weight cites its page`).toBe(2)
        lastWeight = weight
      }
    }
  })
})

describe('questions', () => {
  const targets: string[] = [...MATERNAL_ORGAN_IDS, ...PREGNANCY_PART_IDS]

  it('has 1 to 3 beats pointing at real scene targets', () => {
    for (const q of Object.values(QUESTIONS)) {
      expect(q.beats.length, q.id).toBeGreaterThanOrEqual(1)
      expect(q.beats.length, q.id).toBeLessThanOrEqual(3)
      for (const b of q.beats) {
        expect(b.targets.length, q.id).toBeGreaterThan(0)
        for (const t of b.targets) expect(targets, q.id).toContain(t)
      }
      if (q.weeks) {
        expect(q.weeks[0]).toBeGreaterThanOrEqual(WEEK_MIN)
        expect(q.weeks[1]).toBeLessThanOrEqual(WEEK_MAX)
        expect(q.weeks[0]).toBeLessThan(q.weeks[1])
      }
    }
  })

  it('answers something in every body region', () => {
    for (const r of BODY_REGIONS) expect(questionsForRegion(r).length, r).toBeGreaterThan(0)
    expect(questionsForRegion('chest').map((q) => q.id)).toEqual(['heartburn', 'breathless'])
  })
})

describe('gate and safety', () => {
  it('says whether each gate substance crosses', () => {
    for (const g of Object.values(GATE_FACTS)) expect(['yes', 'no', 'rarely']).toContain(g.crosses)
  })

  it("keeps the spec's four red flags, each once", () => {
    const ids = SAFETY.redFlags.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ['bleeding', 'severePain', 'reducedMovements', 'fever']) expect(ids).toContain(id)
  })
})

describe('physiology traps', () => {
  it('sends fat-soluble substances through the lymph in the villi and portal captions', () => {
    const lymphRouted = foods.some((f) => f.journey.some((s) => SUBSTANCE_INFO[s].absorbedVia === 'lymph'))
    expect(lymphRouted).toBe(true)
    for (const id of ['villi', 'portal'] as const) {
      expect(JOURNEY_STOPS[id].caption.text.en).toMatch(/lymph/)
      expect(JOURNEY_STOPS[id].caption.text.ru).toMatch(/лимф/)
    }
  })

  it('gives the uterine artery, placenta and cord an early caption with sources', () => {
    for (const id of ['uterineArtery', 'placenta', 'cord'] as const) {
      const early = JOURNEY_STOPS[id].early
      expect(early, id).toBeDefined()
      expect(early!.sources.length).toBeGreaterThan(0)
      expect(early!.text.en).not.toBe(JOURNEY_STOPS[id].caption.text.en)
    }
  })
})

describe('lookups', () => {
  it('switches to the early caption before week 12 only where one exists', () => {
    expect(stopCaption('placenta', EARLY_PLACENTA_WEEK - 1)).toBe(JOURNEY_STOPS.placenta.early)
    expect(stopCaption('placenta', EARLY_PLACENTA_WEEK)).toBe(JOURNEY_STOPS.placenta.caption)
    expect(stopCaption('stomach', 8)).toBe(JOURNEY_STOPS.stomach.caption)
  })

  it('ends a journey on the first journey substance in use that week, else the fallback', () => {
    expect(journeyEnding('yogurt', 32)).toMatchObject({ substance: 'calcium', babyPart: 'bones' })
    expect(journeyEnding('salmon', 27)).toMatchObject({ substance: 'dha', babyPart: 'brain' })
    expect(journeyEnding('coffee', 20)).toEqual({ fact: WEEKS[20].fallbackEnding, babyPart: WEEKS[20].babyPart })
    for (const k of KEY_WEEKS) expect(journeyEnding('eggs', k), `eggs at ${k}`).toMatchObject({ substance: 'choline', babyPart: 'brain' })
  })

  it('picks the glance of the same variant as the caption', () => {
    for (const id of JOURNEY_STOP_IDS)
      for (const week of [4, 8, EARLY_PLACENTA_WEEK - 1, EARLY_PLACENTA_WEEK, 20, 40]) {
        const early = stopCaption(id, week) === JOURNEY_STOPS[id].early
        expect(stopGlance(id, week), `${id} at ${week}`).toBe(early ? JOURNEY_STOPS[id].earlyGlance : JOURNEY_STOPS[id].glance)
      }
    expect(stopGlance('placenta', 8)).toBe(JOURNEY_STOPS.placenta.earlyGlance)
    expect(stopGlance('placenta', 20)).toBe(JOURNEY_STOPS.placenta.glance)
    expect(stopGlance('stomach', 8)).toBe(JOURNEY_STOPS.stomach.glance)
  })

  it('never throws on unknown ids or odd weeks', () => {
    const unknownFood = 'pizza' as FoodId
    const unknownStop = 'appendix' as JourneyStopId
    const unknownFact = 'toString' as SceneFactId
    expect(stopCaption(unknownStop, 20)).toBeUndefined()
    expect(stopGlance(unknownStop, 20)).toBeUndefined()
    expect(stopGlance('toString' as JourneyStopId, 8)).toBeUndefined()
    expect(sceneFactAt(unknownFact, 20)).toBeNull()
    expect(journeyEnding(unknownFood, 20)).toEqual({ fact: WEEKS[20].fallbackEnding, babyPart: WEEKS[20].babyPart })
    expect(questionsForRegion('elbow' as BodyRegion)).toEqual([])
    for (const week of [Number.NaN, Infinity, -Infinity]) {
      expect(weekContent(week)).toBe(WEEKS[keyWeekFor(DEFAULT_WEEK)])
      expect(stopCaption('placenta', week)).toBe(JOURNEY_STOPS.placenta.caption)
      expect(stopGlance('placenta', week)).toBe(JOURNEY_STOPS.placenta.glance)
      expect(journeyEnding('yogurt', week).substance).toBe('calcium')
      expect(sceneFactAt('hearsSound', week)).toBeNull()
      expect(sceneFactAt('villiAlike', week)).toBe(SCENE_FACTS.villiAlike)
    }
  })

  it('uses the nearest key week for weeks outside 4 to 40', () => {
    expect(weekContent(-3)).toBe(WEEKS[8])
    expect(weekContent(2)).toBe(WEEKS[8])
    expect(weekContent(55)).toBe(WEEKS[40])
    expect(stopCaption('placenta', 2)).toBe(JOURNEY_STOPS.placenta.early)
    expect(stopCaption('placenta', 55)).toBe(JOURNEY_STOPS.placenta.caption)
    expect(stopGlance('placenta', 2)).toBe(JOURNEY_STOPS.placenta.earlyGlance)
    expect(stopGlance('placenta', 55)).toBe(JOURNEY_STOPS.placenta.glance)
    expect(journeyEnding('milk', 55)).toMatchObject({ substance: 'calcium' })
    expect(sceneFactAt('headDown', 55)).toBe(SCENE_FACTS.headDown)
    expect(sceneFactAt('heartbeatStarts', 2)).toBeNull()
  })

  it('finds content by band and gates scene facts by week', () => {
    expect(weekContent(9)).toBe(WEEKS[8])
    expect(weekContent(37)).toBe(WEEKS[40])
    expect(sceneFactAt('hearsSound', 18)).toBeNull()
    expect(sceneFactAt('hearsSound', 20)).toBe(SCENE_FACTS.hearsSound)
    expect(sceneFactAt('villiAlike', 4)).toBe(SCENE_FACTS.villiAlike)
  })
})
