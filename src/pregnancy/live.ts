/**
 * The scene week as the renderers see it, synced once per frame by whoever draws first (organs,
 * hull or the pregnancy parts). Everything here is a cache of pure functions of the scene week and
 * the flow (BUILD_PLAN 4.2): no state of its own.
 *
 * - `field` and `fieldUniforms`: the displacement field at the scene week, shared by the organ
 *   materials (Organs.tsx), the diaphragm and the uterus mesh.
 * - fx.deform: set to the same field (particles and the bolus follow the organs), or null in the
 *   legacy explorer, where the body is not pregnant.
 */
import { fx } from '../core/fx'
import { useApp } from '../core/store'
import { getSceneWeek } from '../shared/selectors'
import { createFieldUniforms, displace, newFieldState, updateFieldState, writeFieldUniforms, zeroFieldUniforms } from './field'
import type * as THREE from 'three'

export const live = {
  /** scene week being drawn */
  week: NaN,
  /** the pregnancy is drawn (false in the legacy explorer) */
  active: false,
  /** bumps whenever week or active changes */
  version: 0,
  field: newFieldState(),
  fieldUniforms: createFieldUniforms(),
}

const liveDeformer = (p: THREE.Vector3) => {
  displace(live.field, p.x, p.y, p.z, p)
}

/** Brings the live caches up to the current scene week. Cheap when nothing changed. */
export function syncLive(): boolean {
  const active = useApp.getState().flow.kind !== 'explore'
  const week = getSceneWeek()
  if (week === live.week && active === live.active) return false
  live.week = week
  live.active = active
  live.version++
  if (active) {
    updateFieldState(live.field, week)
    writeFieldUniforms(live.fieldUniforms, live.field)
    fx.deform = liveDeformer
  } else {
    zeroFieldUniforms(live.fieldUniforms)
    fx.deform = null
  }
  return true
}
