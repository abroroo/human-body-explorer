import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { takeControl, useCameraControl } from '../core/camera'
import { useApp } from '../core/store'
import { GATE_TOUR_ID } from '../gate'
import { mealJourneyId, questionJourneyId } from '../journeys'
import { useProfile } from '../shared/profile'
import { getSceneWeek } from '../shared/selectors'
import { DEFAULT_WEEK, gestationalAge, parseIsoDate } from '../shared/week'
import { TOURS } from '../tours'
import { actions, BODY, bodyType, bootFlow, flowAfterTour, HOME, PLATE, watchTourEnd, WEEK_STEP } from './flow'

const TODAY = '2026-12-17'

beforeEach(() => {
  const app = useApp.getState()
  app.exitTour()
  app.setScrubWeek(null)
  app.setToday(TODAY)
  app.setFlow(PLATE)
  useProfile.getState().hydrate(null)
})

describe('pure transitions', () => {
  it('boots into the body, or the pregnancy\'s home once its first run is done', () => {
    expect(bootFlow({ explore: true, onboarded: true })).toEqual(BODY)
    expect(bootFlow({ explore: false, onboarded: false })).toEqual(BODY)
    expect(bootFlow({ explore: false, onboarded: true })).toEqual(HOME)
  })

  it('leads from the first journey to "drag to now", and back to the same place elsewhere', () => {
    expect(flowAfterTour(PLATE)).toEqual(WEEK_STEP)
    const card = { kind: 'home', card: { kind: 'plate' } } as const
    expect(flowAfterTour(card)).toBe(card)
    expect(flowAfterTour(WEEK_STEP)).toBe(WEEK_STEP)
    const settings = { kind: 'settings' } as const
    expect(flowAfterTour(settings)).toBe(settings)
  })
})

describe('the first run, end to end on the stores', () => {
  it('plate -> journey -> drag to now -> home, with zero typing', () => {
    const stop = watchTourEnd()
    actions.pickFood('yogurt')
    expect(useApp.getState().tour.id).toBe(mealJourneyId('yogurt', DEFAULT_WEEK))
    expect(useApp.getState().flow).toEqual(PLATE)

    actions.closeTour()
    expect(useApp.getState().flow).toEqual(WEEK_STEP)

    // the drag scrubs live, the release sets the due date and ends the scrub
    useApp.getState().setScrubWeek(23.4)
    expect(getSceneWeek()).toBeCloseTo(23.4)
    actions.releaseWeek(24)
    const p = useProfile.getState()
    expect(p).toMatchObject({ mode: 'pregnant', dueDateSource: 'drag', onboarded: false })
    expect(gestationalAge(p.dueDate!, parseIsoDate(TODAY)!)).toEqual({ days: 168, weeks: 24, day: 0 })
    expect(useApp.getState().scrubWeek).toBeNull()
    expect(getSceneWeek()).toBe(24)

    actions.finishOnboarding()
    expect(useProfile.getState().onboarded).toBe(true)
    expect(useApp.getState().flow).toEqual(HOME)
    stop()
  })

  it('accepts a plausible typed date and refuses others without changing anything', () => {
    useApp.getState().setFlow(WEEK_STEP)
    expect(actions.typeDueDate('2030-01-01')).toBe(false)
    expect(actions.typeDueDate('2026-13-01')).toBe(false)
    expect(useProfile.getState().dueDate).toBeNull()
    expect(actions.typeDueDate('2027-05-06')).toBe(true)
    expect(useProfile.getState()).toMatchObject({ dueDate: '2027-05-06', dueDateSource: 'typed', mode: 'pregnant' })
  })

  it('"I\'m not pregnant" goes home as a guest and keeps a scrubbed week', () => {
    useApp.getState().setFlow(WEEK_STEP)
    useApp.getState().setScrubWeek(31)
    actions.chooseGuest()
    expect(useProfile.getState()).toMatchObject({ mode: 'guest', dueDate: null, onboarded: true })
    expect(useApp.getState().flow).toEqual(HOME)
    expect(getSceneWeek()).toBe(31)
  })
})

describe('home', () => {
  beforeEach(() => useApp.getState().setFlow(HOME))

  it('opens and closes one card at a time', () => {
    actions.openCard({ kind: 'baby' })
    expect(useApp.getState().flow).toEqual({ kind: 'home', card: { kind: 'baby' } })
    actions.openCard({ kind: 'body', region: 'back' })
    expect(useApp.getState().flow).toEqual({ kind: 'home', card: { kind: 'body', region: 'back' } })
    actions.closeCard()
    expect(useApp.getState().flow).toEqual(HOME)
  })

  it('plays journeys, questions and the gate on top of the open card, and returns to it', () => {
    const stop = watchTourEnd()
    const card = { kind: 'home', card: { kind: 'body', region: 'chest' } } as const
    useApp.getState().setFlow(card)
    actions.askQuestion('heartburn')
    expect(useApp.getState().tour.id).toBe(questionJourneyId('heartburn', DEFAULT_WEEK))
    expect(useProfile.getState().seen).toContain('question:heartburn')
    actions.closeTour()
    expect(useApp.getState().flow).toBe(card)

    actions.openGate()
    expect(useApp.getState().tour.id).toBe(GATE_TOUR_ID)
    actions.closeTour()
    expect(useApp.getState().flow).toBe(card)
    stop()
  })

  it('a journey or question with nothing to play (paused) changes nothing: no tour, no seen mark', () => {
    useProfile.getState().setPaused(true)
    actions.pickFood('eggs')
    actions.askQuestion('heartburn')
    expect(useApp.getState().tour.id).toBeNull()
    expect(useProfile.getState().seen).not.toContain('question:heartburn')
    useProfile.getState().setPaused(false)
  })

  it('the camera is the user\'s until they follow the guide or start a card or journey themselves', () => {
    const control = () => useCameraControl.getState().control
    takeControl()
    actions.backToNow()
    expect(control()).toBe('free')
    actions.openCard({ kind: 'baby' })
    expect(control()).toBe('guided')
    takeControl()
    actions.pickFood('eggs')
    expect(control()).toBe('guided')
    takeControl()
    actions.followGuide()
    expect(control()).toBe('guided')
    // paused: a food plays nothing, so the camera stays where the user put it
    actions.closeTour()
    takeControl()
    useProfile.getState().setPaused(true)
    actions.pickFood('eggs')
    expect(control()).toBe('free')
    useProfile.getState().setPaused(false)
    actions.followGuide()
  })

  it('"back to now" ends a scrub', () => {
    useApp.getState().setScrubWeek(36)
    actions.backToNow()
    expect(useApp.getState().scrubWeek).toBeNull()
  })

  it('settings and back', () => {
    actions.openSettings()
    expect(useApp.getState().flow).toEqual({ kind: 'settings' })
    actions.closeSettings()
    expect(useApp.getState().flow).toEqual(HOME)
  })

  it('delete everything forgets the profile and starts again at the body', async () => {
    useProfile.getState().setDueDate('2027-05-06', 'drag')
    useProfile.getState().completeOnboarding()
    useApp.getState().setScrubWeek(30)
    actions.pickFood('eggs')
    useApp.getState().setFlow({ kind: 'settings' })
    await actions.deleteEverything()
    expect(useProfile.getState()).toMatchObject({ onboarded: false, dueDate: null, mode: null, hydrated: true })
    expect(useApp.getState()).toMatchObject({ flow: BODY, scrubWeek: null, tour: { id: null } })
  })
})

describe('the body type', () => {
  it('is the flow: the body explorer, or anywhere in the pregnancy', () => {
    expect(bodyType(BODY)).toBe('body')
    expect(bodyType(PLATE)).toBe('pregnancy')
    expect(bodyType(HOME)).toBe('pregnancy')
    expect(bodyType({ kind: 'settings' })).toBe('pregnancy')
  })

  it('leads from the body to the pregnancy\'s first run, or its home once that is done, and back', () => {
    useApp.getState().setFlow(BODY)
    useApp.getState().select('heart')
    actions.choosePregnancy()
    expect(useApp.getState().flow).toEqual(PLATE)
    expect(useApp.getState().selected).toBeNull()
    actions.chooseBody()
    expect(useApp.getState().flow).toEqual(BODY)

    useProfile.getState().setDueDate('2027-05-06', 'drag')
    useProfile.getState().completeOnboarding()
    actions.choosePregnancy()
    expect(useApp.getState().flow).toEqual(HOME)
  })

  it('plays the body explorer\'s tours and closes an organ\'s card', () => {
    useApp.getState().setFlow(BODY)
    actions.playTour(TOURS[0].id)
    expect(useApp.getState().tour.id).toBe(TOURS[0].id)
    actions.closeTour()
    expect(useApp.getState().flow).toEqual(BODY)
    useApp.getState().isolate('heart')
    actions.closeOrgan()
    expect(useApp.getState()).toMatchObject({ selected: null, isolated: null })
  })
})
