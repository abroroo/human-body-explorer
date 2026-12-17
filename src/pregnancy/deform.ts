import type * as THREE from 'three'
import type { Vec3 } from '../core/types'
import { clampWeek } from '../shared/week'
import { displace, newFieldState, updateFieldState, type FieldState } from './field'

/**
 * Organ displacement by week as one smooth field (BUILD_PLAN 5.4): where a point of the
 * non-pregnant body sits at `week`. Near each organ it moves points the way that organ moves (the
 * organ meshes use the GLSL twin of the same field, field.ts), and it is zero along the aorta,
 * iliac vessels and venae cavae, so particles in them stay put.
 */

const memo = new Map<string, FieldState>()

function stateFor(week: number): FieldState {
  const w = clampWeek(week)
  const key = w.toFixed(2)
  let st = memo.get(key)
  if (!st) {
    if (memo.size > 200) memo.clear()
    st = updateFieldState(newFieldState(), w)
    memo.set(key, st)
  }
  return st
}

/** Pure: the displaced position of `p` at `week` (C uses it for numeric camera targets). */
export function deformPoint(p: Vec3, week: number): Vec3 {
  return displace(stateFor(week), p[0], p[1], p[2], [0, 0, 0]) as Vec3
}

/**
 * In-place deformer for fx.deform at `week`; null when nothing moves (a week that is not a
 * number). Each call returns a function bound to that week's field.
 */
export function makeDeformer(week: number): ((p: THREE.Vector3) => void) | null {
  if (!Number.isFinite(week)) return null
  const st = updateFieldState(newFieldState(), clampWeek(week))
  return (p: THREE.Vector3) => {
    displace(st, p.x, p.y, p.z, p)
  }
}
