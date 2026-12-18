import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyProfile, useProfile } from '../../shared/profile'
import type { ProfileData } from '../../shared/types'
import { hydrateProfile, persistProfile } from './persist'
import {
  DB_NAME,
  idbProfileStorage,
  LANG_KEY,
  memoryProfileStorage,
  openProfileStorage,
  PROFILE_KEY,
  sanitizeProfile,
  type AppStorage,
} from './profileStorage'

// a tiny localStorage for the node environment
const mem = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
})

const profile = (patch: Partial<ProfileData> = {}): ProfileData => ({ ...emptyProfile(), updatedAt: 1, ...patch })
const dbNames = async () => (await indexedDB.databases()).map((d) => d.name)
const text = (b: Blob) => b.text()

beforeEach(() => {
  mem.clear()
  useProfile.getState().reset()
})

describe('sanitizeProfile', () => {
  it('accepts a valid record unchanged', () => {
    const p = profile({ mode: 'pregnant', dueDate: '2027-05-06', dueDateSource: 'drag', onboarded: true, seen: ['week:20'] })
    expect(sanitizeProfile(p)).toEqual(p)
  })

  it('returns null for nothing, junk or another schema version', () => {
    expect(sanitizeProfile(undefined)).toBeNull()
    expect(sanitizeProfile('profile')).toBeNull()
    expect(sanitizeProfile([1, 2])).toBeNull()
    expect(sanitizeProfile({ ...profile(), schemaVersion: 2 })).toBeNull()
  })

  it('repairs damaged fields instead of trusting them', () => {
    const out = sanitizeProfile({
      schemaVersion: 1,
      mode: 'pregnant',
      dueDate: '2027-02-30',
      dueDateSource: 'guess',
      onboarded: 'yes',
      paused: 1,
      region: 'mars',
      seen: ['week:20', 7, 'week:20', null],
      feedback: 'loud',
      updatedAt: Number.NaN,
    })
    // an impossible date cannot anchor a pregnancy
    expect(out).toEqual({ ...emptyProfile(), seen: ['week:20'] })
  })

  it('never keeps a due date for a guest', () => {
    const out = sanitizeProfile(profile({ mode: 'guest', dueDate: '2027-05-06', dueDateSource: 'typed' }))
    expect(out).toMatchObject({ mode: 'guest', dueDate: null, dueDateSource: null })
  })
})

describe('IndexedDB storage', () => {
  let storage: AppStorage
  beforeEach(async () => {
    storage = idbProfileStorage()
    await storage.clear()
  })

  it('saves and loads the profile in its own database', async () => {
    expect(await storage.load()).toBeNull()
    const p = profile({ mode: 'guest', onboarded: true })
    await storage.save(p)
    expect(await storage.load()).toEqual(p)
    expect(await dbNames()).toContain(DB_NAME)
    expect(storage.persistent).toBe(true)
  })

  it('delete everything removes the database and the language key', async () => {
    mem.set(LANG_KEY, 'ru')
    await storage.save(profile({ onboarded: true }))
    await storage.clear()
    expect(await dbNames()).not.toContain(DB_NAME)
    expect(mem.has(LANG_KEY)).toBe(false)
    // and the app can store again afterwards
    await storage.save(profile({ paused: true }))
    expect(await storage.load()).toMatchObject({ paused: true })
  })

  it('exports everything stored as readable JSON', async () => {
    mem.set(LANG_KEY, 'ru')
    const p = profile({ mode: 'pregnant', dueDate: '2027-05-06', dueDateSource: 'typed', onboarded: true })
    await storage.save(p)
    const blob = await storage.exportJson()
    expect(blob.type).toBe('application/json')
    const doc = JSON.parse(await text(blob))
    expect(doc).toMatchObject({ app: 'Inside Nine', format: 1, profile: p, language: 'ru' })
  })

  it('loads a damaged record as a repaired one', async () => {
    const raw = indexedDB.open(DB_NAME)
    raw.onupgradeneeded = () => raw.result.createObjectStore('kv')
    await new Promise((r) => (raw.onsuccess = r))
    const tx = raw.result.transaction('kv', 'readwrite')
    tx.objectStore('kv').put({ schemaVersion: 1, mode: 'alien', seen: 'x' }, PROFILE_KEY)
    await new Promise((r) => (tx.oncomplete = r))
    raw.result.close()
    expect(await storage.load()).toEqual(emptyProfile())
  })
})

describe('memory storage and the fallback', () => {
  it('works the same way without surviving a reload', async () => {
    const s = memoryProfileStorage()
    expect(s.persistent).toBe(false)
    await s.save(profile({ onboarded: true }))
    expect(await s.load()).toMatchObject({ onboarded: true })
    mem.set(LANG_KEY, 'en')
    await s.clear()
    expect(await s.load()).toBeNull()
    expect(mem.has(LANG_KEY)).toBe(false)
  })

  it('falls back to memory when IndexedDB is missing, without an error', async () => {
    const real = globalThis.indexedDB
    vi.stubGlobal('indexedDB', undefined)
    try {
      const s = await openProfileStorage()
      expect(s.persistent).toBe(false)
    } finally {
      vi.stubGlobal('indexedDB', real)
    }
  })

  it('falls back to memory when IndexedDB fails to open', async () => {
    const real = globalThis.indexedDB
    vi.stubGlobal('indexedDB', {
      open: () => {
        throw new DOMException('blocked', 'InvalidStateError')
      },
    })
    try {
      expect((await openProfileStorage()).persistent).toBe(false)
    } finally {
      vi.stubGlobal('indexedDB', real)
    }
  })

  it('uses IndexedDB when it works', async () => {
    expect((await openProfileStorage()).persistent).toBe(true)
  })

  it('creates no database until the first save, so a delete leaves nothing behind on the next launch', async () => {
    await idbProfileStorage().clear()
    const s = await openProfileStorage()
    expect(await s.load()).toBeNull()
    expect(await dbNames()).not.toContain(DB_NAME)
    await s.save(profile({ onboarded: true }))
    expect(await dbNames()).toContain(DB_NAME)
    await s.clear()
    // the next launch reads, finds nothing and still creates nothing
    const next = await openProfileStorage()
    expect(await next.load()).toBeNull()
    expect(await dbNames()).not.toContain(DB_NAME)
  })

  it('repairs a database that lost its store', async () => {
    await idbProfileStorage().clear()
    const raw = indexedDB.open(DB_NAME)
    await new Promise((r) => (raw.onsuccess = r))
    raw.result.close()
    const s = await openProfileStorage()
    expect(s.persistent).toBe(true)
    await s.save(profile({ onboarded: true }))
    expect(await s.load()).toMatchObject({ onboarded: true })
  })
})

describe('hydrate and save on change', () => {
  afterEach(() => vi.useRealTimers())

  it('hydrates from storage, then saves changes debounced', async () => {
    const s = memoryProfileStorage()
    await s.save(profile({ mode: 'guest', onboarded: true, updatedAt: 5 }))
    const save = vi.spyOn(s, 'save')
    const p = persistProfile(s, 300)
    await hydrateProfile(s)
    expect(useProfile.getState()).toMatchObject({ hydrated: true, mode: 'guest', onboarded: true })
    expect(save).not.toHaveBeenCalled()

    vi.useFakeTimers()
    useProfile.getState().setPaused(true)
    useProfile.getState().setFeedback(false)
    expect(save).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(350)
    expect(save).toHaveBeenCalledTimes(1)
    expect(await s.load()).toMatchObject({ paused: true, feedback: false })
    p.stop()
  })

  it('writes nothing before hydration and nothing after a reset', async () => {
    const s = memoryProfileStorage()
    const save = vi.spyOn(s, 'save')
    const p = persistProfile(s, 10)
    vi.useFakeTimers()
    useProfile.setState({ hydrated: false })
    useProfile.getState().setPaused(true)
    await vi.advanceTimersByTimeAsync(50)
    expect(save).not.toHaveBeenCalled()

    useProfile.getState().hydrate(null)
    useProfile.getState().markSeen('week:20')
    useProfile.getState().reset()
    await vi.advanceTimersByTimeAsync(50)
    expect(save).not.toHaveBeenCalled()
    p.stop()
  })

  it('flush writes a pending change at once', async () => {
    const s = memoryProfileStorage()
    const p = persistProfile(s, 10_000)
    await hydrateProfile(s)
    useProfile.getState().setDueDate('2027-05-06', 'typed')
    await p.flush()
    expect(await s.load()).toMatchObject({ dueDate: '2027-05-06', dueDateSource: 'typed', mode: 'pregnant' })
    p.stop()
  })

  it('starts empty when storage cannot be read', async () => {
    const s = memoryProfileStorage()
    vi.spyOn(s, 'load').mockRejectedValue(new Error('broken'))
    await hydrateProfile(s)
    expect(useProfile.getState()).toMatchObject({ hydrated: true, onboarded: false })
  })
})
