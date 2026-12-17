import { describe, expect, it } from 'vitest'
import { QUESTIONS } from '../content'
import { MATERNAL_ORGAN_IDS, PREGNANCY_PART_IDS, QUESTION_IDS, type BodyQuestion } from '../shared/types'
import { MAX_WORDS_PER_SCREEN, wordCount } from '../shared/text'
import { EFFECTS } from '../tours/effects'
import { buildQuestionJourney, questionJourneyId } from './index'
import { composeQuestionJourney, QUESTION_SECONDS } from './question'

const TARGETS = new Set<string>([...MATERNAL_ORGAN_IDS, ...PREGNANCY_PART_IDS])

describe('body-question journeys', () => {
  for (const id of QUESTION_IDS)
    it(`${id} builds a valid scene at weeks 8, 20, 36 and 40`, () => {
      const q = QUESTIONS[id]
      for (const w of [8, 20, 31.6, 36, 40]) {
        const j = buildQuestionJourney(id, w)
        expect(j.id).toBe(questionJourneyId(id, w))
        expect(j.id).toMatch(/^question:[a-zA-Z]+:w\d+$/)
        expect(j).toMatchObject({ kind: 'question', week: Math.round(w), questionId: id, title: q.label, summary: q.ask, stops: [] })
        // one step per beat, about 15 s in all
        expect(j.steps).toHaveLength(q.beats.length)
        expect(j.steps.reduce((a, s) => a + s.duration, 0)).toBeCloseTo(QUESTION_SECONDS, 5)
        j.steps.forEach((s, i) => {
          const beat = q.beats[i]
          expect(s.caption).toEqual(beat.text)
          for (const l of ['en', 'ru'] as const) expect(wordCount(s.title[l]) + wordCount(s.caption[l])).toBeLessThanOrEqual(MAX_WORDS_PER_SCREEN)
          expect(s.duration).toBeGreaterThanOrEqual(3)
          // the beat's targets are focused and labelled, never hidden
          expect(s.focus).toEqual(beat.targets)
          for (const t of beat.targets) {
            expect(TARGETS.has(t)).toBe(true)
            expect(s.hide ?? []).not.toContain(t)
          }
          for (const e of s.effects) expect(EFFECTS[e.type], e.type).toBeDefined()
          const target = s.camera.target
          if (typeof target === 'string') expect(beat.targets).toContain(target)
          else for (const x of target) expect(Number.isFinite(x)).toBe(true)
        })
      }
    })

  it('moves the baby in the belly question only', () => {
    const kicks = buildQuestionJourney('kicks', 24)
    for (const s of kicks.steps) expect(s.effects.some((e) => e.type === 'anatomy:kick')).toBe(true)
    // the bladder beat shows where the baby's head lies: no kicking there
    for (const id of QUESTION_IDS.filter((x) => QUESTIONS[x].region !== 'belly'))
      for (const s of buildQuestionJourney(id, 36).steps) expect(s.effects.some((e) => e.type === 'anatomy:kick')).toBe(false)
  })

  it('frames pregnancy parts where the layout puts them at that week', () => {
    const q: BodyQuestion = { ...QUESTIONS.kicks, beats: [{ text: { en: 'a', ru: 'a' }, targets: ['uterus'] }] }
    const early = composeQuestionJourney(q, 12).steps[0].camera
    const late = composeQuestionJourney(q, 36).steps[0].camera
    expect(late.target).not.toEqual(early.target)
    expect(late.distance!).toBeGreaterThan(early.distance!)
  })

  it('falls back to the camera framing the organ itself when only the runtime knows where it is', () => {
    const q: BodyQuestion = { ...QUESTIONS.heartburn, beats: [{ text: { en: 'a', ru: 'a' }, targets: ['portalVein'] }] }
    expect(composeQuestionJourney(q, 20).steps[0].camera.target).toBe('portalVein')
  })
})
