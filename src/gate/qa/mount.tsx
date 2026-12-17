import { createRoot } from 'react-dom/client'
import { useApp } from '../../core/store'
import { applyDesignTokens } from '../../design/css'
import { unlockAudio } from '../../feedback'
import { useProfile } from '../../shared/profile'
import type { SubstanceId } from '../../shared/types'
import { registerTour } from '../../tours'
import { GATE_TOUR_ID, openPlacentaGate, villusCamera } from '../index'
import { PlacentaGateOverlay } from '../PlacentaGateOverlay'
import { useGate } from '../store'
import { gateView } from '../view'

/**
 * QA harness, development only (nothing in the app imports it, so it never ships). Until the
 * shell (A) mounts PlacentaGateOverlay, this mounts it next to the legacy explorer the same way
 * (while the gate tour is active), hides the legacy panels and opens the gate. Used by
 * src/gate/qa/shoot.mjs:
 *   PRE="import('/src/gate/qa/mount.tsx').then(m => m.mountGateForQa())"
 */
export function mountGateForQa() {
  applyDesignTokens()
  // what the shell does at boot: feedback stays silent until the profile is hydrated, and sound
  // until a gesture unlocks audio
  if (!useProfile.getState().hydrated) useProfile.getState().hydrate(null)
  window.addEventListener('pointerdown', unlockAudio, { once: true })
  // the same module instances as the app (dev-server URLs can carry HMR timestamps)
  Object.assign(window, { __gate: { store: useGate, view: gateView, journeyStop: playJourneyStop } })
  let el = document.getElementById('gate-qa')
  if (!el) {
    el = document.createElement('div')
    el.id = 'gate-qa'
    document.body.appendChild(el)
    const style = document.createElement('style')
    style.textContent = '.sidebar, .side-toggle, .info-panel, .tour-bar, .hint, .micro-badge { display: none !important; }'
    document.head.appendChild(style)
    const root = createRoot(el)
    const qaRoot = el
    const render = () => {
      // the shell marks the low-quality path on its root; the gate's backdrop variables follow it
      qaRoot.dataset.quality = useApp.getState().quality
      root.render(useApp.getState().tour.id === GATE_TOUR_ID ? <PlacentaGateOverlay /> : null)
    }
    useApp.subscribe((s, prev) => {
      if (s.tour.id !== prev.tour.id || s.quality !== prev.quality) render()
    })
    render()
  }
  openPlacentaGate()
}

/**
 * Plays a stand-in for a journey's placenta stop (C builds the real one): the gate:villus effect
 * with a meal's substances, on the tour clock, framed like the gut villus.
 */
export function playJourneyStop(substances: SubstanceId[], week = 24) {
  registerTour({
    id: 'qa-placenta-stop',
    title: { en: 'Placenta', ru: 'Плацента' },
    summary: { en: '', ru: '' },
    icon: '',
    steps: [
      {
        title: { en: 'Placenta', ru: 'Плацента' },
        caption: { en: '', ru: '' },
        duration: 3,
        camera: villusCamera(week),
        micro: 'placenta',
        effects: [{ type: 'gate:villus', substances, mag: '×300' }],
      },
    ],
  })
  useApp.getState().startTour('qa-placenta-stop')
}
