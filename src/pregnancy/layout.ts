import * as THREE from 'three'
import { line } from '../core/centerlines'
import { Path3 } from '../core/paths'
import type { Vec3 } from '../core/types'
import { BABY_PARTS, type BabyPart, type PregnancyLayout } from '../shared/types'
import { clampWeek, WEEK_MAX, WEEK_MIN } from '../shared/week'

/**
 * STUB geometry (workstream B replaces the body, keeps the signature and the PregnancyLayout
 * contract in shared/types.ts). Rough placeholder positions so workstream C can build and test its
 * particle network before B's anatomy lands. Not anatomy: do not tune journeys to these numbers.
 */
const memo = new Map<string, PregnancyLayout>()

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]

export function pregnancyLayout(week: number): PregnancyLayout {
  const w = clampWeek(week)
  const key = w.toFixed(2)
  const hit = memo.get(key)
  if (hit) return hit

  const t = (w - WEEK_MIN) / (WEEK_MAX - WEEK_MIN)
  const radii: Vec3 = [lerp(0.3, 1.25, t), lerp(0.38, 1.6, t), lerp(0.28, 1.05, t)]
  const center: Vec3 = [0, lerp(-3.05, -1.3, t), lerp(-0.15, 0.3, t)]
  const fundus: Vec3 = [center[0], center[1] + radii[1], center[2]]

  const placentaCenter = add(center, [0, radii[1] * 0.45, -radii[2] * 0.85])
  const inward = new THREE.Vector3(...center).sub(new THREE.Vector3(...placentaCenter)).normalize()
  const placenta = { center: placentaCenter, normal: inward.toArray() as Vec3, radius: lerp(0.12, 1.0, t) }

  const R = line('aortaToRightIliac'), L = line('aortaToLeftIliac')
  const uR = 0.97, uL = 0.97
  const artery = (origin: THREE.Vector3, side: number) =>
    Path3.spline(
      [origin, add(origin.toArray() as Vec3, [-side * 0.1, -0.3, 0.1]), add(center, [side * radii[0] * 0.9, -radii[1] * 0.3, 0]), placentaCenter],
      0.025,
      0.02,
    )
  const uterineArteries: [Path3, Path3] = [artery(R.at(uR, new THREE.Vector3()), -1), artery(L.at(uL, new THREE.Vector3()), 1)]

  const length = radii[1] * 1.1
  const umbilicus = add(center, [0, -length * 0.1, length * 0.18])
  const cord = Path3.spline([placentaCenter, add(center, [radii[0] * 0.3, radii[1] * 0.2, 0]), umbilicus], lerp(0.01, 0.03, t), 0.02)

  const parts = Object.fromEntries(BABY_PARTS.map((p) => [p, center])) as Record<BabyPart, Vec3>
  parts.brain = add(center, [0, length * 0.4, 0])
  parts.eyes = add(center, [0, length * 0.38, length * 0.1])
  parts.heart = add(center, [0, length * 0.1, length * 0.05])

  const layout: PregnancyLayout = {
    week: w,
    uterus: { center, radii, fundus },
    placenta,
    uterineArteries,
    uterineArteryOrigins: [{ line: 'aortaToRightIliac', u: uR }, { line: 'aortaToLeftIliac', u: uL }],
    cord,
    fetus: { center, length, umbilicus, parts },
  }
  if (memo.size > 400) memo.clear()
  memo.set(key, layout)
  return layout
}
