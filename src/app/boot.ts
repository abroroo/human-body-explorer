/**
 * Everything the shell starts once, before React renders (main.tsx): tokens, the language
 * attribute, the quality tier, the clock, storage and hydration, the boot flow, the system back
 * gesture, and audio on the first gesture. Kept out of React effects so
 * StrictMode's double mount cannot start anything twice.
 */
import { useApp } from '../core/store'
import { applyDesignTokens } from '../design/css'
import { unlockAudio } from '../feedback'
import { useProfile } from '../shared/profile'
import { startClock } from './clock'
import { BODY, bootFlow } from './flow'
import { DEFAULT_SPEED } from './playback'
import { initialQuality, pinnedQuality } from './quality'
import { bootStorage, flushProfile } from './storage'
import { startSystemBack } from './systemBack'

export const isExplore = () => new URLSearchParams(window.location.search).has('explore')

let booted = false

export function bootShell() {
  if (booted) return
  booted = true
  const app = useApp.getState()
  const explore = isExplore()

  applyDesignTokens()
  document.documentElement.lang = app.lang
  useApp.subscribe((s, prev) => {
    if (s.lang !== prev.lang) document.documentElement.lang = s.lang
  })

  // the body first, before the profile is read: nothing about a pregnancy may show to someone who
  // has not chosen it, not even for a frame
  app.setFlow(BODY)
  // tours play at half the engine's original pace unless the viewer chooses otherwise (this session)
  app.setSpeed(DEFAULT_SPEED)
  app.setQuality(pinnedQuality(window.location.search) ?? initialQuality(navigator as Navigator & { deviceMemory?: number }))

  startClock()
  startSystemBack()

  void bootStorage().then(() => {
    // a device that has given the pregnancy something to keep (a week, or "not pregnant") opens on it
    const p = useProfile.getState()
    useApp.getState().setFlow(bootFlow({ explore, onboarded: p.onboarded || p.mode !== null }))
    // sound waits for the first gesture after the profile (and its sound preference) is known:
    // browsers require a gesture, and the product never sounds uninvited
    const unlock = () => {
      unlockAudio()
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('keydown', unlock, true)
    }
    window.addEventListener('pointerdown', unlock, true)
    window.addEventListener('keydown', unlock, true)
  })

  // a change made just before the page goes away is still written
  const flush = () => void flushProfile()
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
}
