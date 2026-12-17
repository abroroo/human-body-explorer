import { afterEach, describe, expect, it } from 'vitest'
import { useApp } from '../core/store'
import { getSceneMode } from '../shared/selectors'
import { useProfile } from '../shared/profile'
import { TOUR_BY_ID, unregisterTour } from '../tours'
import { buildMealJourney, buildQuestionJourney, mealJourneyId, questionJourneyId, startBodyQuestion, startMealJourney } from './index'

describe('starting journeys while week content is paused', () => {
  afterEach(() => {
    useApp.getState().exitTour()
    for (const id of [mealJourneyId('eggs', 20), questionJourneyId('kicks', 20)]) unregisterTour(id)
    useProfile.getState().setPaused(false)
  })

  it('starts nothing, registers nothing and returns null in the body-only scene', () => {
    useProfile.getState().setPaused(true)
    expect(getSceneMode()).toBe('body')
    const before = useApp.getState().tour
    expect(startMealJourney('eggs', 20)).toBeNull()
    expect(startBodyQuestion('kicks', 20)).toBeNull()
    expect(TOUR_BY_ID[mealJourneyId('eggs', 20)]).toBeUndefined()
    expect(TOUR_BY_ID[questionJourneyId('kicks', 20)]).toBeUndefined()
    expect(useApp.getState().tour).toEqual(before)
  })

  it('starts and registers the journey in the pregnancy scene', () => {
    expect(getSceneMode()).toBe('pregnancy')
    const id = startMealJourney('eggs', 20)
    expect(id).toBe(mealJourneyId('eggs', 20))
    expect(TOUR_BY_ID[id!]).toBeDefined()
    expect(useApp.getState().tour).toMatchObject({ id, step: 0, playing: true })
    const q = startBodyQuestion('kicks', 20)
    expect(q).toBe(questionJourneyId('kicks', 20))
    expect(useApp.getState().tour.id).toBe(q)
  })

  it('keeps the builders pure: they do not read the pause', () => {
    useProfile.getState().setPaused(true)
    const paused = [JSON.stringify(buildMealJourney('eggs', 20)), JSON.stringify(buildQuestionJourney('kicks', 20))]
    useProfile.getState().setPaused(false)
    expect([JSON.stringify(buildMealJourney('eggs', 20)), JSON.stringify(buildQuestionJourney('kicks', 20))]).toEqual(paused)
  })
})
