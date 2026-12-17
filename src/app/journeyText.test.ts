import { describe, expect, it } from 'vitest'
import { buildMealJourney, buildQuestionJourney } from '../journeys'
import { wordCount } from '../shared/text'
import { JOURNEY_STOP_IDS } from '../shared/types'
import { glanceFor, journeyText, stepMagnification } from './journeyText'

describe('what the journey bar shows', () => {
  const meal = buildMealJourney('salmon', 24)
  const last = meal.steps.length - 1

  it('a playing meal stop shows a glance (or the title alone), never the whole sentence', () => {
    expect(journeyText(meal, 0, true, false).kind).toBe(meal.stops.length ? 'glance' : 'full')
  })

  it('fills the food into a glance and keeps it within 8 words', () => {
    for (const id of JOURNEY_STOP_IDS)
      for (const w of [8, 24]) {
        const g = glanceFor(id, w, 'yogurt')
        if (!g) continue
        expect(g.en).not.toContain('{fromFood}')
        expect(g.ru).not.toContain('{fromFood}')
        expect(wordCount(g.en)).toBeLessThanOrEqual(8)
      }
  })

  it("prefers the step's own glance when the journey carries one", () => {
    const glance = { en: 'Calcium heads for the bones.', ru: 'Кальций идёт к костям.' }
    const withOwn = { ...meal, steps: meal.steps.map((s) => ({ ...s, glance })) }
    if (meal.stops.length) expect(journeyText(withOwn, 0, true, false)).toEqual({ kind: 'glance', glance })
  })

  it('pausing, the end and every question beat show the whole sentence', () => {
    expect(journeyText(meal, 0, false, false)).toEqual({ kind: 'full', caption: meal.steps[0].caption })
    expect(journeyText(meal, last, false, true)).toEqual({ kind: 'full', caption: meal.steps[last].caption })
    const q = buildQuestionJourney('kicks', 24)
    expect(journeyText(q, 0, true, false)).toEqual({ kind: 'full', caption: q.steps[0].caption })
  })

  it('names the magnification of a close-up step from any of its effects', () => {
    const step = { title: { en: '', ru: '' }, caption: { en: '', ru: '' }, duration: 2, camera: { target: [0, 0, 0] as [number, number, number] } }
    expect(stepMagnification({ ...step, micro: 'placenta', effects: [{ type: 'gate:villus', substances: [], mag: '×200' }] })).toBe('×200')
    expect(stepMagnification({ ...step, effects: [{ type: 'flow', mag: '×200' }] })).toBeNull()
    expect(stepMagnification(undefined)).toBeNull()
  })
})
