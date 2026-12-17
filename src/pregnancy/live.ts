/**
 * The scene week as the renderers see it, synced once per frame by whoever draws first (organs,
 * hull or the pregnancy parts). Everything here is a cache of pure functions of the scene week and
 * the flow (BUILD_PLAN 4.2): no state of its own.
 *
 * - `field` and `fieldUniforms`: the displacement field at the scene week, shared by the organ
 *   materials (Organs.tsx), the diaphragm and the uterus mesh.
 * - fx.deform: set to the same field (particles and the bolus follow the organs), or null in the
 *   legacy explorer and while week content is paused, where the body is not pregnant.
 */
import { fx } from '../core/fx'
import { useApp } from '../core/store'
import { getSceneMode, getSceneWeek } from '../shared/selectors'
import { createFieldUniforms, displace, newFieldState, updateFieldState, writeFieldUniforms, zeroFieldUniforms } from './field'
import type * as THREE from 'three'

export const live = {
  /** scene week being drawn */
  week: NaN,
  /** B's parts are drawn at all (false in the legacy explorer) */
  drawn: false,
  /** the pregnancy is drawn: not in the explorer, and week content not paused (scene mode 'pregnancy') */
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
  const drawn = useApp.getState().flow.kind !== 'explore'
  // paused week content shows the body without a pregnancy: no field, organs at rest (shared/selectors.ts)
  const active = drawn && getSceneMode() === 'pregnancy'
  const week = getSceneWeek()
  if (week === live.week && active === live.active && drawn === live.drawn) return false
  live.week = week
  live.drawn = drawn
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
