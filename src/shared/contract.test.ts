/**
 * Contract tests between workstreams. Every worktree must keep them green; they hold for the stubs
 * and must still hold for the real implementations. Owned by the lead.
 */
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { FOODS, GATE_FACTS, JOURNEY_STOPS, QUESTIONS, WEEKS } from '../content'
import { line } from '../core/centerlines'
import { useApp } from '../core/store'
import { GATE_TOUR_ID, buildGateTour, placentaVillusAt } from '../gate'
import { useGate } from '../gate/store'
import { buildMealJourney, buildQuestionJourney, mealJourneyId, questionJourneyId } from '../journeys'
import { pregnancyLayout } from '../pregnancy/layout'
import { ORGANS } from '../systems/registry'
import { isTourDone, registerTour, TOUR_BY_ID, TOURS, unregisterTour } from '../tours'
import { appView } from './selectors'
import { GATE_MECHANISM, SUBSTANCE_INFO } from './substances'
import { fillTemplate, wordCount } from './text'
import {
  BABY_PARTS,
  FOOD_IDS,
  GATE_SUBSTANCES,
  isJourney,
  JOURNEY_STOP_IDS,
  KEY_WEEKS,
  MATERNAL_ORGAN_IDS,
  PLATE_FOODS,
  QUESTION_IDS,
  SUBSTANCE_IDS,
} from './types'
import type { SkeletalAnchors } from './types'

const v = (p: [number, number, number]) => new THREE.Vector3(...p)

describe('ids', () => {
  it('maternal organ ids match the anatomy registry', () => {
    expect([...MATERNAL_ORGAN_IDS].sort()).toEqual(ORGANS.map((o) => o.id).sort())
  })

  it('every substance has a colour and a name; every gate substance a mechanism', () => {
    for (const id of SUBSTANCE_IDS) expect(SUBSTANCE_INFO[id].name.ru).toBeTruthy()
    for (const id of GATE_SUBSTANCES) expect(GATE_MECHANISM[id]).toBeTruthy()
  })

  it('the plate holds five of the twelve foods', () => {
    expect(PLATE_FOODS).toHaveLength(5)
    for (const id of PLATE_FOODS) expect(FOOD_IDS).toContain(id)
  })
})

describe('content shape (E)', () => {
  it('covers every id', () => {
    expect(Object.keys(FOODS).sort()).toEqual([...FOOD_IDS].sort())
    expect(Object.keys(WEEKS).map(Number).sort((a, b) => a - b)).toEqual([...KEY_WEEKS])
    expect(Object.keys(QUESTIONS).sort()).toEqual([...QUESTION_IDS].sort())
    expect(Object.keys(JOURNEY_STOPS).sort()).toEqual([...JOURNEY_STOP_IDS].sort())
    expect(Object.keys(GATE_FACTS).sort()).toEqual([...GATE_SUBSTANCES].sort())
  })

  it('keys match the ids inside', () => {
    for (const [k, f] of Object.entries(FOODS)) expect(f.id).toBe(k)
    for (const [k, w] of Object.entries(WEEKS)) expect(w.week).toBe(Number(k))
    for (const [k, q] of Object.entries(QUESTIONS)) expect(q.id).toBe(k)
    for (const f of Object.values(FOODS)) expect(f.journey.length).toBeGreaterThanOrEqual(1)
    for (const f of Object.values(FOODS)) expect(f.journey.length).toBeLessThanOrEqual(3)
  })

  it('keeps stop glances within 8 words with any food, and early glances beside early captions', () => {
    for (const s of Object.values(JOURNEY_STOPS)) {
      for (const g of [s.glance, s.earlyGlance])
        if (g)
          for (const lang of ['en', 'ru'] as const)
            for (const f of Object.values(FOODS)) expect(wordCount(fillTemplate(g, lang, { fromFood: f.fromFood })), `${s.id} ${lang}`).toBeLessThanOrEqual(8)
      if (s.earlyGlance) expect(s.early, s.id).toBeDefined()
    }
  })

  it('gives a review note to every claim under review, and only to those', () => {
    const claims: { needsReview: boolean; reviewNote?: string }[] = []
    for (const f of Object.values(FOODS)) claims.push(...f.components, ...(f.note ? [f.note] : []))
    for (const w of Object.values(WEEKS)) claims.push(w.baby, w.body, w.size, w.fallbackEnding, ...w.uses.map((u) => u.fact))
    for (const q of Object.values(QUESTIONS)) claims.push(q, ...(q.whenToCall ? [q.whenToCall] : []))
    for (const s of Object.values(JOURNEY_STOPS)) claims.push(s.caption, ...(s.early ? [s.early] : []))
    for (const g of Object.values(GATE_FACTS)) claims.push(g.caption)
    for (const c of claims) expect(c.needsReview).toBe(!!c.reviewNote?.trim())
  })

  it('states a size weight as a non-negative number or null, with the length source among its sources', () => {
    for (const w of Object.values(WEEKS)) {
      if (w.size.weightG !== null) expect(w.size.weightG).toBeGreaterThanOrEqual(0)
      if (w.size.sources) expect(w.size.sources.map((s) => s.url)).toContain(w.size.source.url)
    }
  })
})

describe('pregnancy layout (B)', () => {
  it('is deterministic and complete', () => {
    for (const w of [4, 8, 20, 33.5, 40]) {
      const a = pregnancyLayout(w)
      const b = pregnancyLayout(w)
      expect(a.uterus).toEqual(b.uterus)
      expect(Array.from(a.cord.pts)).toEqual(Array.from(b.cord.pts))
      for (const part of BABY_PARTS) expect(a.fetus.parts[part]).toHaveLength(3)
    }
  })

  it('connects to the existing arteries and to the baby', () => {
    for (const w of [8, 24, 40]) {
      const L = pregnancyLayout(w)
      L.uterineArteryOrigins.forEach((o, i) => {
        const origin = line(o.line).at(o.u, new THREE.Vector3())
        expect(L.uterineArteries[i].start.distanceTo(origin)).toBeLessThan(1e-3)
      })
      expect(L.cord.end.distanceTo(v(L.fetus.umbilicus))).toBeLessThan(1e-3)
      expect(L.cord.start.distanceTo(v(L.placenta.center))).toBeLessThanOrEqual(L.placenta.radius + 1e-3)
    }
  })
})

describe('journeys (C) and the gate (D) on the tour engine', () => {
  it('builds journeys with the agreed ids and stop markers', () => {
    const meal = buildMealJourney('yogurt', 20.4)
    expect(meal.id).toBe(mealJourneyId('yogurt', 20))
    expect(meal.id).toBe('meal:yogurt:w20')
    expect(isJourney(meal)).toBe(true)
    for (const s of meal.stops) expect(s.step).toBeLessThan(meal.steps.length)
    const q = buildQuestionJourney('heartburn', 31.6)
    expect(q.id).toBe(questionJourneyId('heartburn', 32))
    expect(q.id).toBe('question:heartburn:w32')
    expect(buildGateTour(20).id).toBe(GATE_TOUR_ID)
    expect(placentaVillusAt(20)).toHaveLength(3)
  })

  it('registers generated tours without touching the legacy list', () => {
    const before = TOURS.length
    const meal = buildMealJourney('coffee', 12)
    registerTour(meal)
    expect(TOUR_BY_ID[meal.id]).toBe(meal)
    expect(TOURS).toHaveLength(before)
    useApp.getState().startTour(meal.id)
    expect(isTourDone()).toBe(false)
    useApp.getState().exitTour()
    unregisterTour(meal.id)
    expect(TOUR_BY_ID[meal.id]).toBeUndefined()
    unregisterTour('portal')
    expect(TOUR_BY_ID.portal).toBeDefined()
  })
})

describe('state model across workstreams', () => {
  it('shows a generated journey as a view over the flow, without a second machine', () => {
    const flow = { kind: 'home', card: { kind: 'plate' } } as const
    const meal = buildMealJourney('eggs', 24)
    registerTour(meal)
    expect(appView(flow, meal.id)).toEqual({ kind: 'journey', journey: meal, flow })
    unregisterTour(meal.id)
    const gate = buildGateTour(24)
    registerTour(gate)
    expect(appView(flow, GATE_TOUR_ID)).toMatchObject({ kind: 'journey', journey: { kind: 'gate' } })
    unregisterTour(GATE_TOUR_ID)
  })

  it('moves the gate only through its declared transitions', () => {
    const g = useGate.getState()
    g.reset()
    g.drop(true)
    expect(useGate.getState().state).toEqual({ kind: 'idle' })
    g.pick('caffeine')
    g.drop(true)
    expect(useGate.getState().state).toEqual({ kind: 'crossing', substance: 'caffeine' })
    g.pick('iron')
    g.drop(false)
    expect(useGate.getState().state).toEqual({ kind: 'idle' })
  })
})

describe('skeletal anchors (B)', () => {
  it('match the shared shape', async () => {
    const { skeletalAnchors } = await import('../pregnancy/layout')
    const anchors: SkeletalAnchors = skeletalAnchors(24)
    for (const p of Object.values(anchors)) expect(p).toHaveLength(3)
    const layout = pregnancyLayout(24)
    if (layout.skeletal) expect(layout.skeletal).toEqual(anchors)
  })
})
