import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SCENE_FACT_IDS, SCENE_FACTS } from '../content'
import { useApp } from '../core/store'
import { useProfile } from '../shared/profile'
import { CUE_FACT, CUE_MIN_GAP, cueFitsWeek, currentSceneWeek, factHolds, HAPTIC_FACT, HAPTIC_MIN_GAP, hapticFitsWeek, HEARTBEAT_MIN_GAP } from './gates'
import { haptic, HAPTIC_PATTERNS } from './haptics'

/** The week the content gives for the first heartbeat: the tests read it, never assume it. */
const heartbeatFrom = SCENE_FACTS.heartbeatStarts.fromWeek!

describe('week gates from the sourced content', () => {
  beforeEach(() => useProfile.getState().hydrate(null))
  afterEach(() => {
    useApp.getState().setScrubWeek(null)
    useProfile.getState().reset()
    vi.unstubAllGlobals()
  })

  it('every gate names a fact that exists and carries a week', () => {
    for (const fact of [...Object.values(CUE_FACT), ...Object.values(HAPTIC_FACT)]) {
      expect(SCENE_FACT_IDS).toContain(fact)
      expect(SCENE_FACTS[fact!].fromWeek).toBeTypeOf('number')
    }
  })

  it('the heartbeat waits for the week the content gives; other cues play at any week', () => {
    expect(cueFitsWeek('heartbeat', heartbeatFrom - 1)).toBe(false)
    expect(cueFitsWeek('heartbeat', heartbeatFrom)).toBe(true)
    expect(hapticFitsWeek('heartbeat', heartbeatFrom - 0.5)).toBe(false)
    expect(cueFitsWeek('tap', 4)).toBe(true)
    expect(hapticFitsWeek('detent', 4)).toBe(true)
  })

  it('when in doubt the baby says nothing: no week, no fact, a failing lookup', () => {
    expect(factHolds('heartbeatStarts', Number.NaN)).toBe(false)
    expect(factHolds('heartbeatStarts', undefined)).toBe(false)
    expect(factHolds('noSuchFact' as never, 30)).toBe(false)
    expect(factHolds(undefined, Number.NaN)).toBe(true)
  })

  it('without a week it reads the scene week, derived, nothing stored', () => {
    useApp.getState().setScrubWeek(4)
    expect(currentSceneWeek()).toBe(4)
    expect(cueFitsWeek('heartbeat')).toBe(4 >= heartbeatFrom)
    useApp.getState().setScrubWeek(20)
    expect(cueFitsWeek('heartbeat')).toBe(true)
  })

  it('a heartbeat keeps a slow, illustrative pace', () => {
    expect(HEARTBEAT_MIN_GAP).toBeGreaterThanOrEqual(1.5)
    expect(CUE_MIN_GAP.heartbeat).toBe(HEARTBEAT_MIN_GAP)
    expect(HAPTIC_MIN_GAP.heartbeat).toBe(HEARTBEAT_MIN_GAP)
  })

  it('the heartbeat vibration follows the week and the pace', () => {
    const vibrate = vi.fn(() => true)
    vi.stubGlobal('navigator', { vibrate })
    let now = 10_000
    vi.stubGlobal('performance', { now: () => now })
    haptic('heartbeat', { week: heartbeatFrom - 1 })
    expect(vibrate).not.toHaveBeenCalled()
    haptic('heartbeat', { week: 20 })
    expect(vibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.heartbeat)
    now += 500
    haptic('heartbeat', { week: 20 })
    expect(vibrate).toHaveBeenCalledTimes(1)
    now += HEARTBEAT_MIN_GAP * 1000
    haptic('heartbeat', { week: 20 })
    expect(vibrate).toHaveBeenCalledTimes(2)
    haptic('tap')
    expect(vibrate).toHaveBeenCalledTimes(3)
  })
})
