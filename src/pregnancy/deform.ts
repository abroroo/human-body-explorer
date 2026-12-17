import type * as THREE from 'three'
import type { Vec3 } from '../core/types'

/**
 * STUB (workstream B replaces the bodies, keeps the signatures). Organ displacement by week as a
 * smooth field: where a point of the non-pregnant body sits at `week`. Near each organ it should
 * move points the way that organ moves, so particles and the bolus stay inside displaced organs.
 */

/** Pure: the displaced position of `p` at `week` (C uses it for numeric camera targets). */
export function deformPoint(p: Vec3, _week: number): Vec3 {
  return [p[0], p[1], p[2]]
}

/** In-place deformer for fx.deform at `week`; null when nothing moves (stub: always null). */
export function makeDeformer(_week: number): ((p: THREE.Vector3) => void) | null {
  return null
}
