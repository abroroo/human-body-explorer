import type { Flow, ScenePreset } from '../shared/types'

/**
 * STUB (workstream A replaces the body, keeps the signature). The static look of the scene for a
 * flow state at a scene week: framing, which organs are ghosted or focused, hull opacity, labels.
 * Derived, never stored. Pure, and it must return the same object for the same (flow, week): the
 * scene calls it for every organ on every frame (scene/visual.ts activePreset).
 * null = the neutral look (everything at its base opacity, nothing pickable).
 */
export function scenePreset(_flow: Flow, _week: number): ScenePreset | null {
  return null
}
