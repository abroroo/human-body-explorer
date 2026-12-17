/**
 * Where the profile lives on the device (workstream A). The only code that touches IndexedDB.
 *
 * - idbProfileStorage: IndexedDB through idb-keyval, in its own database ('inside-nine', store
 *   'kv'), one key ('profile').
 * - memoryProfileStorage: the same interface in memory, used when IndexedDB is missing or broken
 *   (some private modes). The app works; nothing survives a reload.
 * - openProfileStorage: picks one at boot, never throws.
 *
 * "Delete everything" (clear) removes the database itself and the language key in localStorage, so
 * nothing the app wrote is left on the device. The database is created by the first save only:
 * opening the app (or reading after a delete) never leaves an empty database behind.
 */
import { clear as idbClear, get, set, type UseStore } from 'idb-keyval'
import { emptyProfile, PROFILE_SCHEMA_VERSION } from '../../shared/profile'
import type { PregnancyMode, ProfileData, ProfileStorage, Region } from '../../shared/types'
import { parseIsoDate } from '../../shared/week'

export const DB_NAME = 'inside-nine'
export const STORE_NAME = 'kv'
export const PROFILE_KEY = 'profile'
/** The language preference (core/store.ts writes it); "delete everything" removes it too. */
export const LANG_KEY = 'bf3d-lang'

/** A ProfileStorage that also says whether it survives a reload (settings tells the user if not). */
export interface AppStorage extends ProfileStorage {
  readonly persistent: boolean
}

const MODES: readonly PregnancyMode[] = ['pregnant', 'guest', 'partner']
const REGIONS: readonly Region[] = ['us', 'uk', 'who']
const MAX_SEEN = 500

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Pure: turns whatever storage returned into a valid ProfileData, or null when there is nothing
 * usable. Unknown or malformed fields fall back to their empty values, so a damaged record can
 * never crash the app or show a wrong week.
 */
export function sanitizeProfile(raw: unknown): ProfileData | null {
  if (!isRecord(raw) || raw.schemaVersion !== PROFILE_SCHEMA_VERSION) return null
  const base = emptyProfile()
  const dueDate = typeof raw.dueDate === 'string' && parseIsoDate(raw.dueDate) ? raw.dueDate : null
  const mode = MODES.includes(raw.mode as PregnancyMode) ? (raw.mode as PregnancyMode) : null
  const source = raw.dueDateSource === 'drag' || raw.dueDateSource === 'typed' ? raw.dueDateSource : null
  const seen = Array.isArray(raw.seen) ? [...new Set(raw.seen.filter((s): s is string => typeof s === 'string'))].slice(-MAX_SEEN) : []
  return {
    ...base,
    // a pregnant profile without a valid date is not pregnant: it falls back to "no week set"
    mode: mode === 'pregnant' && !dueDate ? null : mode,
    dueDate: mode === 'guest' ? null : dueDate,
    dueDateSource: dueDate && mode !== 'guest' ? source : null,
    onboarded: raw.onboarded === true,
    paused: raw.paused === true,
    region: REGIONS.includes(raw.region as Region) ? (raw.region as Region) : null,
    seen,
    feedback: typeof raw.feedback === 'boolean' ? raw.feedback : base.feedback,
    updatedAt: typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0,
  }
}

function readLang(): string | null {
  try {
    return localStorage.getItem(LANG_KEY)
  } catch {
    return null
  }
}

function forgetLang() {
  try {
    localStorage.removeItem(LANG_KEY)
  } catch {
    /* storage blocked: nothing was written either */
  }
}

/** The export file: everything the app keeps about the user, readable by a person. */
export function exportBlob(profile: ProfileData | null, now = new Date()): Blob {
  const doc = { app: 'Inside Nine', format: 1, exportedAt: now.toISOString(), profile, language: readLang() }
  return new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' })
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.deleteDatabase(name)
      req.onsuccess = req.onerror = () => resolve()
      // another tab still holds a connection: the delete completes when it closes; the store is
      // already empty, so there is nothing left to wait for
      req.onblocked = () => resolve()
    } catch {
      resolve()
    }
  })
}

const promisify = <T,>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })

/**
 * An idb-keyval store that manages its own connection: opened lazily, closed when another tab
 * deletes or upgrades the database (so "delete everything" in one tab is never blocked by another),
 * and closable before this tab deletes it.
 */
function managedStore(dbName: string, storeName: string) {
  let dbp: Promise<IDBDatabase> | null = null
  const request = (version?: number) => {
    const req = indexedDB.open(dbName, version)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(storeName)) req.result.createObjectStore(storeName)
    }
    return promisify(req)
  }
  const open = () => {
    if (dbp) return dbp
    const forget = () => {
      if (dbp === p) dbp = null
    }
    const p: Promise<IDBDatabase> = request()
      .then((db) => {
        if (db.objectStoreNames.contains(storeName)) return db
        // a database without our store (damaged or made by something else): add the store
        db.close()
        return request(db.version + 1)
      })
      .then(
        (db) => {
          db.onversionchange = () => {
            db.close()
            forget()
          }
          db.onclose = forget
          return db
        },
        (e: unknown) => {
          forget()
          throw e
        },
      )
    dbp = p
    return p
  }
  /**
   * Whether the database exists, without creating it: an open that would create it (version 0) is
   * aborted in its upgrade. Reading never creates the database; only the first save does.
   */
  const exists = (): Promise<boolean> => {
    if (dbp) return Promise.resolve(true)
    return new Promise((resolve, reject) => {
      let creating = false
      const req = indexedDB.open(dbName)
      req.onupgradeneeded = (e) => {
        if (e.oldVersion !== 0) return
        creating = true
        req.transaction?.abort()
      }
      req.onsuccess = () => {
        req.result.close()
        resolve(true)
      }
      req.onerror = (e) => {
        if (!creating) return reject(req.error)
        e.preventDefault()
        resolve(false)
      }
    })
  }
  const use: UseStore = (mode, callback) => open().then((db) => callback(db.transaction(storeName, mode).objectStore(storeName)))
  const close = async () => {
    const p = dbp
    dbp = null
    if (p) (await p.catch(() => null))?.close()
  }
  return { use, close, exists }
}

export function idbProfileStorage(): AppStorage {
  const store = managedStore(DB_NAME, STORE_NAME)
  return {
    persistent: true,
    async load() {
      // nothing stored yet: answer without creating the database
      if (!(await store.exists())) return null
      return sanitizeProfile(await get(PROFILE_KEY, store.use))
    },
    async save(data) {
      await set(PROFILE_KEY, data, store.use)
    },
    async clear() {
      try {
        // empty first: if the delete below has to wait for another tab, nothing is left meanwhile
        await idbClear(store.use)
      } catch {
        /* never opened, or already gone */
      }
      await store.close()
      await deleteDatabase(DB_NAME)
      forgetLang()
    },
    async exportJson() {
      return exportBlob(await this.load())
    },
  }
}

export function memoryProfileStorage(): AppStorage {
  let data: ProfileData | null = null
  return {
    persistent: false,
    async load() {
      return data ? { ...data, seen: [...data.seen] } : null
    },
    async save(d) {
      data = { ...d, seen: [...d.seen] }
    },
    async clear() {
      data = null
      forgetLang()
    },
    async exportJson() {
      return exportBlob(await this.load())
    },
  }
}

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))])

/**
 * The storage for this device: IndexedDB when it works, memory otherwise. Probes with a real read
 * (private modes may expose indexedDB and then fail or hang), with a timeout. Never throws.
 */
export async function openProfileStorage(timeoutMs = 2000): Promise<AppStorage> {
  if (typeof indexedDB === 'undefined') return memoryProfileStorage()
  const idb = idbProfileStorage()
  try {
    await withTimeout(idb.load(), timeoutMs)
    return idb
  } catch {
    return memoryProfileStorage()
  }
}
