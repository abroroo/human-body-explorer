import { createRoot } from 'react-dom/client'
import { useApp } from '../../core/store'
import { applyDesignTokens } from '../../design/css'
import { GATE_TOUR_ID, openPlacentaGate } from '../index'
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
  // the same module instances as the app (dev-server URLs can carry HMR timestamps)
  Object.assign(window, { __gate: { store: useGate, view: gateView } })
  let el = document.getElementById('gate-qa')
  if (!el) {
    el = document.createElement('div')
    el.id = 'gate-qa'
    document.body.appendChild(el)
    const style = document.createElement('style')
    style.textContent = '.sidebar, .side-toggle, .info-panel, .tour-bar, .hint, .micro-badge { display: none !important; }'
    document.head.appendChild(style)
    const root = createRoot(el)
    const render = () => root.render(useApp.getState().tour.id === GATE_TOUR_ID ? <PlacentaGateOverlay /> : null)
    useApp.subscribe((s, prev) => {
      if (s.tour.id !== prev.tour.id) render()
    })
    render()
  }
  openPlacentaGate()
}
