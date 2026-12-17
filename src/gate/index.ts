import { useApp } from '../core/store'
import type { Vec3 } from '../core/types'
import { getSceneWeek } from '../shared/selectors'
import type { Journey } from '../shared/types'
import { registerTour } from '../tours'

/**
 * STUB (workstream D replaces the bodies, keeps the signatures). The placenta gate is a one-step
 * tour (micro: 'placenta', effect 'gate:interactive') so camera, body fade and labels come from the
 * tour engine; the drag tray is D's DOM overlay (PlacentaGateOverlay), mounted by the shell while
 * this tour is active. Kept free of rendering code so journey data can import it.
 */
export const GATE_TOUR_ID = 'placenta-gate'

/**
 * World point where the placental-villus close-up is drawn (like micro/places.ts for the gut).
 * Journeys (C) aim the camera here at the placenta stop. Stub: a fixed point in front of the belly.
 */
export function placentaVillusAt(_week: number): Vec3 {
  return [0, -1.9, 1.6]
}

export function buildGateTour(week: number): Journey {
  const at = placentaVillusAt(week)
  return {
    id: GATE_TOUR_ID,
    kind: 'gate',
    week: Math.round(week),
    icon: '',
    title: { en: 'The placenta gate', ru: 'Плацентарный барьер' },
    summary: { en: 'What crosses to the baby', ru: 'Что проходит к малышу' },
    stops: [],
    steps: [
      {
        title: { en: 'The placenta gate', ru: 'Плацентарный барьер' },
        caption: { en: '', ru: '' },
        // interactive: the gate animates in real time; the tour clock only frames the step
        duration: 600,
        camera: { target: at, dir: [0, 0.2, 1], distance: 3.2 },
        micro: 'placenta',
        effects: [{ type: 'gate:interactive' }],
      },
    ],
  }
}

/** Opens the gate at the scene week (called by the shell). */
export function openPlacentaGate() {
  registerTour(buildGateTour(getSceneWeek()))
  useApp.getState().startTour(GATE_TOUR_ID)
}
