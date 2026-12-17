/**
 * Boot and save the profile (workstream A): hydrate before anything personal shows, then save on
 * change, debounced. Saves the persisted fields only (shared/profile.ts profileData).
 */
import { profileData, useProfile, type ProfileState } from '../../shared/profile'
import type { ProfileData } from '../../shared/types'
import type { AppStorage } from './profileStorage'

const KEYS = Object.keys(profileData(useProfile.getState())) as (keyof ProfileData)[]
const changed = (a: ProfileState, b: ProfileState) => KEYS.some((k) => a[k] !== b[k])

export interface Persistence {
  /** write a pending change now (page hidden, before export) */
  flush: () => Promise<void>
  /** drop a pending change (delete everything) */
  cancel: () => void
  stop: () => void
}

/**
 * Saves the profile `delayMs` after the last change. Nothing is written until the profile is
 * hydrated, and nothing after a reset (updatedAt 0): "delete everything" must leave storage empty.
 * A failed write is reported once in the console; the app keeps working from memory.
 */
export function persistProfile(storage: AppStorage, delayMs = 300): Persistence {
  let timer: ReturnType<typeof setTimeout> | null = null
  let last = ''
  let warned = false

  const cancel = () => {
    if (timer) clearTimeout(timer)
    timer = null
  }

  const write = async () => {
    timer = null
    const s = useProfile.getState()
    if (!s.hydrated || s.updatedAt === 0) return
    const data = profileData(s)
    const json = JSON.stringify(data)
    if (json === last) return
    last = json
    try {
      await storage.save(data)
    } catch (e) {
      last = ''
      if (!warned) console.warn('Inside Nine: could not save on this device', e)
      warned = true
    }
  }

  const unsub = useProfile.subscribe((s, prev) => {
    if (!s.hydrated) return
    if (!prev.hydrated) {
      // what was just read from storage is already saved
      last = JSON.stringify(profileData(s))
      return
    }
    if (!changed(s, prev)) return
    if (s.updatedAt === 0) {
      cancel()
      last = ''
      return
    }
    cancel()
    timer = setTimeout(() => void write(), delayMs)
  })

  return {
    flush: () => {
      cancel()
      return write()
    },
    cancel,
    stop: () => {
      cancel()
      unsub()
    },
  }
}

/** Reads storage into the profile store. A failed read starts empty (never blocks the app). */
export async function hydrateProfile(storage: AppStorage) {
  let data: ProfileData | null = null
  try {
    data = await storage.load()
  } catch {
    data = null
  }
  useProfile.getState().hydrate(data)
}
