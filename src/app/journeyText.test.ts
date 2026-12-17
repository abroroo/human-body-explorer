import { describe, expect, it } from 'vitest'
import { buildMealJourney, buildQuestionJourney } from '../journeys'
import { journeyText, stepMagnification } from './journeyText'

describe('what the journey bar shows', () => {
  const meal = buildMealJourney('salmon', 24)
  const last = meal.steps.length - 1

  it('a playing meal stop shows a glance (or the title alone), never the whole sentence', () => {
    expect(journeyText(meal, 0, true, false).kind).toBe(meal.stops.length ? 'glance' : 'full')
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
