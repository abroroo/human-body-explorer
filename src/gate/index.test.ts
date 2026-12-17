import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useApp } from '../core/store'
import { useProfile } from '../shared/profile'
import { TOUR_BY_ID, unregisterTour } from '../tours'
import { GATE_TOUR_ID, openPlacentaGate, preloadPlacentaGate } from './index'

describe('opening the placenta gate', () => {
  beforeEach(() => {
    useApp.getState().exitTour()
    unregisterTour(GATE_TOUR_ID)
  })
  afterEach(() => {
    useProfile.getState().setPaused(false)
    useApp.getState().exitTour()
    unregisterTour(GATE_TOUR_ID)
  })

  it('opens the gate tour while the pregnancy is shown', () => {
    useProfile.getState().setPaused(false)
    expect(openPlacentaGate()).toEqual({ opened: true, tourId: GATE_TOUR_ID })
    expect(useApp.getState().tour.id).toBe(GATE_TOUR_ID)
    expect(TOUR_BY_ID[GATE_TOUR_ID]).toBeDefined()
  })

  it('refuses while week content is paused: nothing built, registered or started', () => {
    useProfile.getState().setPaused(true)
    expect(openPlacentaGate()).toEqual({ opened: false, reason: 'paused' })
    expect(useApp.getState().tour.id).toBeNull()
    expect(TOUR_BY_ID[GATE_TOUR_ID]).toBeUndefined()
  })

  it('loads nothing ahead while paused, and starts loading otherwise', () => {
    useProfile.getState().setPaused(true)
    expect(preloadPlacentaGate()).toBe(false)
    useProfile.getState().setPaused(false)
    expect(preloadPlacentaGate()).toBe(true)
  })
})

describe('the shared villus framing', () => {
  it('frames the placenta stop from the villus centre with the one shared view', async () => {
    const { VILLUS_VIEW, villusCamera, placentaVillusAt } = await import('./index')
    const cam = villusCamera(24)
    expect(cam.target).toEqual(placentaVillusAt(24))
    expect(cam.dir).toEqual(VILLUS_VIEW.dir)
    expect(cam.distance).toBe(VILLUS_VIEW.distance)
  })
})
