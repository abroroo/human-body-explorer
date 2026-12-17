/**
 * The user's own data: the only state that is persisted (IndexedDB, on the device only).
 * Owned by the lead; frozen while workstreams run. Workstream A loads it at boot (hydrate) and
 * saves it on change (src/app/storage/); nobody else writes to storage.
 *
 * Transient app state (flow, scrubbed week, today, tours, language) lives in core/store.ts (useApp).
 * Transitions: hydrate (boot) -> setDueDate | setGuest -> completeOnboarding; setPaused, setFeedback,
 * markSeen any time; reset on "delete everything".
 */
import { create } from 'zustand'
import type { ProfileData, Region } from './types'

export const PROFILE_SCHEMA_VERSION = 1 as const

export const emptyProfile = (): ProfileData => ({
  schemaVersion: PROFILE_SCHEMA_VERSION,
  mode: null,
  dueDate: null,
  dueDateSource: null,
  onboarded: false,
  paused: false,
  region: null,
  seen: [],
  feedback: true,
  updatedAt: 0,
})

export interface ProfileState extends ProfileData {
  /** storage has been read (or failed); until then the shell shows nothing personal */
  hydrated: boolean

  /** replace everything with what storage returned (null = nothing stored yet) */
  hydrate: (data: ProfileData | null) => void
  /** "drag to now" or the typed fallback; switches to pregnant mode */
  setDueDate: (dueDate: string, source: 'drag' | 'typed') => void
  /** "I'm not pregnant" */
  setGuest: () => void
  completeOnboarding: () => void
  setPaused: (paused: boolean) => void
  setRegion: (region: Region | null) => void
  setFeedback: (on: boolean) => void
  markSeen: (key: string) => void
  /** forget everything in memory (the shell also clears storage) */
  reset: () => void
}

/** The persisted part of the state, for saving. */
export function profileData(s: ProfileState): ProfileData {
  const { schemaVersion, mode, dueDate, dueDateSource, onboarded, paused, region, seen, feedback, updatedAt } = s
  return { schemaVersion, mode, dueDate, dueDateSource, onboarded, paused, region, seen, feedback, updatedAt }
}

export const useProfile = create<ProfileState>((set, get) => {
  const touch = <T extends Partial<ProfileData>>(patch: T) => set({ ...patch, updatedAt: Date.now() })
  return {
    ...emptyProfile(),
    hydrated: false,

    hydrate: (data) => set({ ...emptyProfile(), ...(data ?? {}), hydrated: true }),
    setDueDate: (dueDate, source) => touch({ dueDate, dueDateSource: source, mode: 'pregnant' }),
    setGuest: () => touch({ mode: 'guest', dueDate: null, dueDateSource: null }),
    completeOnboarding: () => touch({ onboarded: true }),
    setPaused: (paused) => touch({ paused }),
    setRegion: (region) => touch({ region }),
    setFeedback: (feedback) => touch({ feedback }),
    markSeen: (key) => {
      if (!get().seen.includes(key)) touch({ seen: [...get().seen, key] })
    },
    reset: () => set({ ...emptyProfile(), hydrated: true }),
  }
})
