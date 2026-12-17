import { useApp } from '../core/store'
import type { Vec3 } from '../core/types'
import { COLOR } from '../design/tokens'
import { registerLabels } from '../micro/labels'
import { pregnancyLayout } from '../pregnancy/layout'
import { getSceneMode, getSceneWeek } from '../shared/selectors'
import type { Journey } from '../shared/types'
import { registerTour } from '../tours'
import type { CameraSpec } from '../tours/types'
import { GATE_UI } from './i18n'

/**
 * The placenta gate is a one-step tour (micro: 'placenta', effect 'gate:interactive') so camera,
 * body fade and labels come from the tour engine; the drag tray is D's DOM overlay
 * (PlacentaGateOverlay), mounted by the shell while this tour is active. Kept free of rendering
 * code so journey data can import it; the 3D scene loads on demand (effects.ts).
 */
export const GATE_TOUR_ID = 'placenta-gate'

/**
 * Label ids of the villus parts, for journey steps that want in-scene labels (anchors are
 * registered by the scene while it is shown). The gate itself names them in its legend.
 */
export const GATE_LABELS = ['gateMaternal', 'gateLayer', 'gateFetal'] as const

registerLabels({
  gateMaternal: { name: GATE_UI.labelMaternal, color: COLOR.bloodRich },
  gateLayer: { name: GATE_UI.labelLayer, color: COLOR.gateSoft },
  gateFetal: { name: GATE_UI.labelFetal, color: COLOR.baby },
})

/**
 * World point at the CENTRE of the placental-villus close-up: the middle of the placenta at that
 * week, so the camera seems to fly into it. The villus stands about 1.6 units tall along +Y around
 * it, like the gut villus (micro/Villus.tsx), so both can be framed alike.
 */
export function placentaVillusAt(week: number): Vec3 {
  const c = pregnancyLayout(week).placenta.center
  return [c[0], c[1], c[2]]
}

/**
 * The one framing rule for the two villus close-ups (agreed with C): each villus is seen from its
 * own centre with this view, slightly from the right and above. Both stand about 1.6 units tall
 * around that centre, so the gut villus and the placental villus read alike. C frames its gut
 * villus with `{ target: <its centre>, ...VILLUS_VIEW }`.
 */
export const VILLUS_VIEW = { dir: [0.2, 0.15, 1] as Vec3, distance: 4.2 } as const

/** A journey's placenta stop, framed by the shared rule. */
export function villusCamera(week: number): CameraSpec {
  return { target: placentaVillusAt(week), ...VILLUS_VIEW }
}

/**
 * The gate's own framing: the villus sits in the upper part of a portrait phone, clear of the tray
 * below (the target is below its centre), seen almost straight on so both cut faces read.
 */
export function gateCamera(week: number): CameraSpec {
  const [x, y, z] = placentaVillusAt(week)
  return { target: [x, y - 0.6, z], dir: [0, 0.1, 1], distance: 5.2 }
}

export function buildGateTour(week: number): Journey {
  return {
    id: GATE_TOUR_ID,
    kind: 'gate',
    week: Math.round(week),
    icon: '',
    title: GATE_UI.title,
    summary: GATE_UI.summary,
    stops: [],
    steps: [
      {
        title: GATE_UI.title,
        caption: { en: '', ru: '' },
        // interactive and real time: the step's clock only frames it, so it is long
        duration: 3600,
        camera: gateCamera(week),
        micro: 'placenta',
        // the overlay's legend names the parts: leader lines crowd a phone-width close-up
        labels: [],
        effects: [{ type: 'gate:interactive' }],
      },
    ],
  }
}

/** What opening the gate did: it opened, or it did not because week content is paused. */
export type GateOpenResult = { opened: true; tourId: typeof GATE_TOUR_ID } | { opened: false; reason: 'paused' }

/**
 * Starts loading the close-up's code before it is needed (safe to call often). Does nothing while
 * week content is paused, when the gate cannot open. Returns whether it started loading.
 */
export function preloadPlacentaGate(): boolean {
  if (getSceneMode() === 'body') return false
  import('./PlacentaVillus').catch(() => {
    /* loading early is only a head start; the effect loads it again when needed */
  })
  return true
}

/**
 * Opens the gate at the scene week (called by the shell). While the user has paused week content
 * (scene mode 'body') no pregnancy scene may play: nothing is built, registered or started.
 */
export function openPlacentaGate(): GateOpenResult {
  if (getSceneMode() === 'body') return { opened: false, reason: 'paused' }
  preloadPlacentaGate()
  registerTour(buildGateTour(getSceneWeek()))
  useApp.getState().startTour(GATE_TOUR_ID)
  return { opened: true, tourId: GATE_TOUR_ID }
}
