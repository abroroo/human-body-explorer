import { beforeEach, describe, expect, it } from 'vitest'
import { fx } from '../core/fx'
import { useApp } from '../core/store'
import { TOURS } from '../tours'
import { buildMealJourney } from '../journeys'
import { DEFAULT_SPEED, holdAtStopEnd, isHeld, nextSpeed, pause, play, release, speedLabel, SPEEDS, stepTo, stopEnd, waitAfterFirstStop } from './playback'

const tour = TOURS[0]

beforeEach(() => {
  release()
  useApp.getState().exitTour()
  useApp.getState().startTour(tour.id)
})

describe('speed', () => {
  it('defaults to half of the original pace, labelled 1x, which is the 2x end', () => {
    expect(speedLabel(DEFAULT_SPEED)).toBe('1×')
    expect(speedLabel(SPEEDS[SPEEDS.length - 1])).toBe('2×')
    expect(speedLabel(0.25)).toBe('0.5×')
    expect(speedLabel(0.75)).toBe('1.5×')
  })

  it('cycles through the speeds and starts over at the default from anything else', () => {
    expect(nextSpeed(0.5)).toBe(0.75)
    expect(nextSpeed(1)).toBe(0.25)
    expect(nextSpeed(3)).toBe(DEFAULT_SPEED)
  })
})

describe('stop by stop', () => {
  it('plays a stop the viewer went to once and waits at its end, with no toggle', () => {
    stepTo(2)
    const s = useApp.getState().tour
    expect(s).toMatchObject({ step: 2, playing: true })
    expect(isHeld()).toBe(true)
    fx.clock.t = tour.steps[2].duration - 0.001
    holdAtStopEnd(0.05)
    expect(useApp.getState().tour).toMatchObject({ step: 2, playing: false })
    expect(fx.clock.t).toBe(tour.steps[2].duration)
  })

  it('waits only at the end of the whole stop when a stop spans several steps', () => {
    stepTo(1, 2)
    fx.clock.t = tour.steps[1].duration - 0.001
    holdAtStopEnd(0.05)
    expect(useApp.getState().tour.playing).toBe(true)
    // the engine advances by itself inside the stop: still the viewer's stop
    useApp.getState().setStep(2)
    expect(isHeld()).toBe(true)
  })

  it('plays on by itself after play, and pausing keeps the stop', () => {
    stepTo(1)
    pause()
    expect(isHeld()).toBe(true)
    play()
    expect(isHeld()).toBe(false)
    expect(useApp.getState().tour.playing).toBe(true)
  })

  it('lets go when the tour starts again or another step is set from elsewhere', () => {
    stepTo(1)
    useApp.getState().startTour(tour.id)
    expect(isHeld()).toBe(false)
    stepTo(1)
    useApp.getState().setStep(3)
    expect(isHeld()).toBe(false)
  })
})

describe('nothing moves on unless the user pressed play', () => {
  it('a tour the user opens plays its first stop and waits at its end', () => {
    useApp.getState().startTour(tour.id)
    waitAfterFirstStop()
    expect(isHeld()).toBe(true)
    fx.clock.t = tour.steps[0].duration - 0.001
    holdAtStopEnd(0.05)
    expect(useApp.getState().tour).toMatchObject({ step: 0, playing: false })
  })

  it('a journey\'s stop ends where the next one starts; an explorer tour\'s stop is one step', () => {
    const meal = buildMealJourney('salmon', 24)
    const [a, b] = meal.stops
    expect(stopEnd(meal, a.step)).toBe(b.step - 1)
    expect(stopEnd(meal, meal.stops[meal.stops.length - 1].step)).toBe(meal.steps.length - 1)
    expect(stopEnd(tour, 3)).toBe(3)
  })
})
