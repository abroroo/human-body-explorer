import { describe, expect, it } from 'vitest'
import { buildMealJourney, buildQuestionJourney, journeyStep } from '../journeys'
import { QUESTIONS } from '../content'
import { journeyText, stepMagnification } from './journeyText'

describe('what the journey bar shows', () => {
  const meal = buildMealJourney('salmon', 24)
  const last = meal.steps.length - 1

  it('a playing stop shows its glance, or the title alone, never the whole sentence', () => {
    const text = journeyText(meal, 0, true)
    expect(text.kind).toBe('glance')
    if (text.kind === 'glance') expect(text.glance).toEqual(journeyStep(meal, 0)?.glance ?? null)
  })

  it('pausing shows the whole sentence', () => {
    expect(journeyText(meal, 0, false)).toEqual({ kind: 'full', caption: meal.steps[0].caption })
  })

  it('the ending is held in full from its first frame, playing or not', () => {
    expect(journeyText(meal, last, true)).toEqual({ kind: 'held', caption: meal.steps[last].caption, role: 'ending' })
  })

  it("a question closes on when to call, held, as its own kind of step", () => {
    const q = buildQuestionJourney('kicks', 24)
    const end = q.steps.length - 1
    if (QUESTIONS.kicks.whenToCall) expect(journeyText(q, end, true)).toEqual({ kind: 'held', caption: QUESTIONS.kicks.whenToCall.text, role: 'whenToCall' })
  })

  it('names the magnification of a close-up step from any of its effects', () => {
    const step = { title: { en: '', ru: '' }, caption: { en: '', ru: '' }, duration: 2, camera: { target: [0, 0, 0] as [number, number, number] } }
    expect(stepMagnification({ ...step, micro: 'placenta', effects: [{ type: 'gate:villus', substances: [], mag: '×200' }] })).toBe('×200')
    expect(stepMagnification({ ...step, effects: [{ type: 'flow', mag: '×200' }] })).toBeNull()
    expect(stepMagnification(undefined)).toBeNull()
  })
})
