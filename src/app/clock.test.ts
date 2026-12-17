// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useApp } from '../core/store'
import { msUntilNextMidnight, startClock } from './clock'

describe('clock', () => {
  afterEach(() => vi.useRealTimers())

  it('counts the time to the next local midnight', () => {
    expect(msUntilNextMidnight(new Date(2026, 11, 17, 23, 59, 0))).toBe(61_000)
    expect(msUntilNextMidnight(new Date(2026, 11, 17, 12, 0, 0))).toBe(12 * 3600_000 + 1000)
    expect(msUntilNextMidnight(new Date(2026, 11, 31, 23, 59, 59, 900))).toBe(1100)
  })

  it('sets today at start, at midnight and when the page becomes visible', () => {
    vi.useFakeTimers()
    let now = new Date(2026, 11, 17, 23, 59, 0)
    vi.setSystemTime(now)
    const stop = startClock(() => now)
    expect(useApp.getState().today).toBe('2026-12-17')

    now = new Date(2026, 11, 18, 0, 0, 1)
    vi.advanceTimersByTime(61_000)
    expect(useApp.getState().today).toBe('2026-12-18')

    // the phone slept through two midnights: coming back catches up
    now = new Date(2026, 11, 20, 9, 0, 0)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(useApp.getState().today).toBe('2026-12-20')
    stop()
  })
})
