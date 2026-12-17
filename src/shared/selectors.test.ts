import { describe, expect, it } from 'vitest'
import { useApp } from '../core/store'
import { useProfile } from './profile'
import { appView, getSceneWeek, loadStatus, userAge } from './selectors'
import { DEFAULT_WEEK } from './week'

describe('derived state', () => {
  it('derives the scene week from the scrubbed week, else the due date, else the default', () => {
    const app = useApp.getState()
    app.setToday('2026-12-17')
    app.setScrubWeek(null)
    useProfile.getState().reset()
    expect(getSceneWeek()).toBe(DEFAULT_WEEK)
    useProfile.getState().setDueDate('2027-05-06', 'drag')
    expect(getSceneWeek()).toBe(20)
    app.setToday('2026-12-24')
    expect(getSceneWeek()).toBe(21)
    expect(userAge('2027-05-06', '2026-12-24')).toEqual({ days: 147, weeks: 21, day: 0 })
    app.setScrubWeek(55)
    expect(useApp.getState().scrubWeek).toBe(40)
    expect(getSceneWeek()).toBe(40)
    app.setScrubWeek(null)
    useProfile.getState().reset()
    expect(userAge(null, '2026-12-24')).toBeNull()
  })

  it('derives the view from the flow and the tour engine', () => {
    const flow = { kind: 'onboarding', step: 'plate' } as const
    expect(appView(flow, null)).toEqual({ kind: 'flow', flow })
    expect(appView({ kind: 'explore' }, 'portal')).toEqual({ kind: 'legacyTour', tourId: 'portal', flow: { kind: 'explore' } })
  })

  it('derives one load status', () => {
    expect(loadStatus({ received: 5, total: 10, error: null }, false)).toEqual({ kind: 'loading', received: 5, total: 10 })
    expect(loadStatus({ received: 10, total: 10, error: null }, true)).toEqual({ kind: 'ready' })
    expect(loadStatus({ received: 1, total: 10, error: 'HTTP 404' }, false)).toEqual({ kind: 'error', message: 'HTTP 404' })
  })
})
