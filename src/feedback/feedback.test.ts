import { afterEach, describe, expect, it, vi } from 'vitest'
import { useProfile } from '../shared/profile'
import { playCue } from './audio'
import { haptic, HAPTIC_PATTERNS } from './haptics'

describe('feedback', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    useProfile.getState().reset()
  })

  it('haptics are a silent no-op without the Vibration API', () => {
    vi.stubGlobal('navigator', {})
    expect(() => haptic('tap')).not.toThrow()
  })

  it('haptics follow the feedback preference', () => {
    const vibrate = vi.fn(() => true)
    vi.stubGlobal('navigator', { vibrate })
    haptic('success')
    expect(vibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.success)
    useProfile.getState().setFeedback(false)
    haptic('tap')
    expect(vibrate).toHaveBeenCalledTimes(1)
  })

  it('sound stays silent before the first user gesture', () => {
    expect(() => playCue('tap')).not.toThrow()
  })
})
