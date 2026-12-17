import { beforeEach, describe, expect, it } from 'vitest'
import { emptyProfile, profileData, useProfile } from './profile'

describe('profile store', () => {
  beforeEach(() => useProfile.getState().reset())

  it('starts empty and hydrates from storage', () => {
    expect(profileData(useProfile.getState())).toEqual(emptyProfile())
    useProfile.getState().hydrate({ ...emptyProfile(), mode: 'guest', onboarded: true, updatedAt: 5 })
    expect(useProfile.getState()).toMatchObject({ mode: 'guest', onboarded: true, hydrated: true })
    useProfile.getState().hydrate(null)
    expect(useProfile.getState()).toMatchObject({ mode: null, onboarded: false, hydrated: true })
  })

  it('switches between pregnant and guest', () => {
    useProfile.getState().setDueDate('2027-05-06', 'drag')
    expect(useProfile.getState()).toMatchObject({ mode: 'pregnant', dueDate: '2027-05-06', dueDateSource: 'drag' })
    expect(useProfile.getState().updatedAt).toBeGreaterThan(0)
    useProfile.getState().setGuest()
    expect(useProfile.getState()).toMatchObject({ mode: 'guest', dueDate: null, dueDateSource: null })
  })

  it('marks content as seen once', () => {
    useProfile.getState().markSeen('week:20')
    useProfile.getState().markSeen('week:20')
    expect(useProfile.getState().seen).toEqual(['week:20'])
  })

  it('persists only profile fields', () => {
    const keys = Object.keys(profileData(useProfile.getState())).sort()
    expect(keys).toEqual(Object.keys(emptyProfile()).sort())
  })
})
