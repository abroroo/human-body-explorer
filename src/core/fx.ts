import * as THREE from 'three'

/**
 * Per-frame shared visual state written by tour effects and read by the scene.
 * Plain mutable objects (no React state) so 60 fps updates cost nothing.
 */
export interface WaveState {
  /** wave centres in the organ's lumen space (0..1) */
  u: number[]
  /** amplitude per wave, scene units (positive = squeeze) */
  amp: number[]
  width?: number
}

export const fx = {
  waves: {} as Record<string, WaveState>,
  tint: {} as Record<string, { color: string; mix: number }>,
  /** uniform scale pulse per organ (heart beat) */
  pulse: {} as Record<string, number>,
  /** moving points the camera can follow, published by effects */
  trackers: {} as Record<string, THREE.Vector3>,
  /**
   * step-local time, advanced by the tour runtime. `duration` caches the active step's duration
   * (single writer: TourRuntime). Whether the tour plays, and how fast, is read from
   * useApp.getState().tour, never copied here.
   */
  clock: { t: 0, duration: 1 },
  /**
   * Inside Nine: moves a point of the non-pregnant body to where it sits at the scene week (organs
   * pushed aside by the uterus). Set by the pregnancy anatomy (workstream B) whenever the week
   * changes; null = no pregnancy. Applied to Flow-effect particles and the bolus. Not reset
   * between tour steps.
   */
  deform: null as ((p: THREE.Vector3) => void) | null,
}

export function resetFx() {
  fx.waves = {}
  fx.tint = {}
  fx.pulse = {}
  fx.trackers = {}
}

export const stepProgress = () => Math.min(1, fx.clock.t / Math.max(0.001, fx.clock.duration))
