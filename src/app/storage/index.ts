/**
 * The device storage of this session (a resource handle, not app state): opened once at boot.
 * Everything personal waits for `hydrated` (useProfile), which bootStorage sets even when storage
 * fails, so the app never hangs on a broken IndexedDB.
 */
import { useProfile } from '../../shared/profile'
import { hydrateProfile, persistProfile, type Persistence } from './persist'
import { openProfileStorage, type AppStorage } from './profileStorage'

export type { AppStorage } from './profileStorage'

let storage: AppStorage | null = null
let persistence: Persistence | null = null
let booting: Promise<AppStorage> | null = null

/** Opens storage, hydrates the profile and starts saving changes. Safe to call more than once. */
export function bootStorage(): Promise<AppStorage> {
  booting ??= (async () => {
    const s = await openProfileStorage()
    storage = s
    await hydrateProfile(s)
    persistence = persistProfile(s)
    return s
  })()
  return booting
}

/** The storage opened at boot (null before). */
export const currentStorage = () => storage

/** Writes a pending change now (the page is being hidden). */
export const flushProfile = () => persistence?.flush() ?? Promise.resolve()

/** "Delete everything": forget the profile in memory and remove all of it from the device. */
export async function eraseProfile() {
  persistence?.cancel()
  useProfile.getState().reset()
  await storage?.clear()
}

/** The export file of everything stored (pending changes are written first). */
export async function exportProfile(): Promise<Blob | null> {
  await flushProfile()
  return storage ? storage.exportJson() : null
}
