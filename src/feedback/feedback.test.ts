import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useProfile } from '../shared/profile'
import { HAPTIC_IDS } from '../shared/types'
import { playCue } from './audio'
import { haptic, HAPTIC_PATTERNS, hapticsSupported } from './haptics'
import { feedback } from './index'

describe('haptics', () => {
  beforeEach(() => useProfile.getState().hydrate(null))
  afterEach(() => {
    vi.unstubAllGlobals()
    useProfile.getState().reset()
  })

  it('are a silent no-op without the Vibration API (iOS Safari)', () => {
    vi.stubGlobal('navigator', {})
    expect(hapticsSupported()).toBe(false)
    for (const id of HAPTIC_IDS) expect(() => haptic(id)).not.toThrow()
  })

  it('are a silent no-op with no navigator at all', () => {
    vi.stubGlobal('navigator', undefined)
    expect(hapticsSupported()).toBe(false)
    expect(() => haptic('tap')).not.toThrow()
  })

  it('follow the feedback preference', () => {
    const vibrate = vi.fn(() => true)
    vi.stubGlobal('navigator', { vibrate })
    haptic('success')
    expect(vibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.success)
    useProfile.getState().setFeedback(false)
    haptic('tap')
    expect(vibrate).toHaveBeenCalledTimes(1)
  })

  it('wait for the user to touch the page first (Chrome would block and warn)', () => {
    const vibrate = vi.fn(() => true)
    const userActivation = { hasBeenActive: false }
    vi.stubGlobal('navigator', { vibrate, userActivation })
    haptic('tap')
    expect(vibrate).not.toHaveBeenCalled()
    userActivation.hasBeenActive = true
    haptic('tap')
    expect(vibrate).toHaveBeenCalledTimes(1)
  })

  it('stay still until the profile has been read from storage', () => {
    const vibrate = vi.fn(() => true)
    vi.stubGlobal('navigator', { vibrate })
    useProfile.setState({ hydrated: false })
    haptic('select')
    expect(vibrate).not.toHaveBeenCalled()
    useProfile.getState().hydrate({ ...useProfile.getState(), feedback: false })
    haptic('select')
    expect(vibrate).not.toHaveBeenCalled()
    useProfile.getState().setFeedback(true)
    haptic('select')
    expect(vibrate).toHaveBeenCalledTimes(1)
  })

  it('stay still while the page is hidden', () => {
    const vibrate = vi.fn(() => true)
    vi.stubGlobal('navigator', { vibrate })
    vi.stubGlobal('document', { visibilityState: 'hidden' })
    haptic('select')
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('never throw when the browser refuses', () => {
    vi.stubGlobal('navigator', { vibrate: () => { throw new Error('blocked') } })
    expect(() => haptic('detent')).not.toThrow()
  })

  it('confirm, never alarm: short ticks, at most two, at most 150 ms in all', () => {
    for (const id of HAPTIC_IDS) {
      const p = HAPTIC_PATTERNS[id]
      const parts = Array.isArray(p) ? p : [p]
      const pulses = parts.filter((_, i) => i % 2 === 0)
      expect(pulses.length, id).toBeLessThanOrEqual(2)
      for (const ms of pulses) expect(ms, id).toBeLessThanOrEqual(16)
      for (const ms of pulses) expect(ms, id).toBeGreaterThanOrEqual(5)
      expect(parts.reduce((a, b) => a + b, 0), id).toBeLessThanOrEqual(150)
    }
  })
})

describe('feedback', () => {
  beforeEach(() => useProfile.getState().hydrate(null))
  afterEach(() => {
    vi.unstubAllGlobals()
    useProfile.getState().reset()
  })

  it('sound stays silent before the first user gesture', () => {
    expect(() => playCue('tap')).not.toThrow()
  })

  it('pairs a cue with a vibration only when asked, and the mute covers both', () => {
    const vibrate = vi.fn(() => true)
    vi.stubGlobal('navigator', { vibrate })
    feedback('tap')
    expect(vibrate).not.toHaveBeenCalled()
    feedback('pick', 'select')
    expect(vibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.select)
    useProfile.getState().setFeedback(false)
    feedback('pick', 'select')
    expect(vibrate).toHaveBeenCalledTimes(1)
  })
})
