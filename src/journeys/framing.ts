import type { Path3 } from '../core/paths'
import type { Vec3 } from '../core/types'
import { deformPoint } from '../pregnancy/deform'
import type { MaternalOrganId, PregnancyLayout, PregnancyPartId, SceneTargetId } from '../shared/types'
import type { CameraSpec } from '../tours/types'

/**
 * Camera framing for generated journeys, computed from data at build time (pure).
 *
 * Distances are fitted for the 390 x 844 portrait reference: the shell's CameraRig uses them
 * as they are on phones and only moves closer on wider screens (agreed with A).
 */

/** vertical field of view of the scene camera (scene/Scene.tsx) */
const FOV_DEG = 38
/** the portrait reference the shell designs for */
const REFERENCE_ASPECT = 390 / 844
const TAN_V = Math.tan(((FOV_DEG / 2) * Math.PI) / 180)
const TAN_H = TAN_V * REFERENCE_ASPECT

/** camera smoothing of every journey flight: CameraRig turns 0.9 into DURATION.scene (1.2 s) with EASE.inOut */
export const FLIGHT_SMOOTH = 0.9

export interface Box {
  min: Vec3
  max: Vec3
}

export const boxOf = (points: readonly Vec3[]): Box => {
  const min: Vec3 = [Infinity, Infinity, Infinity]
  const max: Vec3 = [-Infinity, -Infinity, -Infinity]
  for (const p of points)
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p[i])
      max[i] = Math.max(max[i], p[i])
    }
  return { min, max }
}

export const unionBoxes = (boxes: readonly Box[]): Box => boxOf(boxes.flatMap((b) => [b.min, b.max]))

export const boxAround = (c: Vec3, half: Vec3): Box => ({
  min: [c[0] - half[0], c[1] - half[1], c[2] - half[2]],
  max: [c[0] + half[0], c[1] + half[1], c[2] + half[2]],
})

export const centreOf = (b: Box): Vec3 => [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2]

/** points along a path, for boxes */
export function samplePath(p: Path3, n = 8): Vec3[] {
  const out: Vec3[] = []
  for (let i = 0; i <= n; i++) {
    const k = Math.min(p.n - 1, Math.round((i / n) * (p.n - 1)))
    out.push([p.pts[k * 3], p.pts[k * 3 + 1], p.pts[k * 3 + 2]])
  }
  return out
}

const norm = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** half extent of a box with half sizes `half` along unit axis `a` */
const extent = (half: Vec3, a: Vec3) => Math.abs(a[0]) * half[0] + Math.abs(a[1]) * half[1] + Math.abs(a[2]) * half[2]

/**
 * A camera looking at the whole box from `dir` in the portrait reference, using `fill` of the
 * frame: the box's extents across and up the view decide the distance, its depth is added.
 */
export function frameBox(box: Box, dir: Vec3, fill = 0.78, minDistance = 0.6): CameraSpec {
  const half: Vec3 = [(box.max[0] - box.min[0]) / 2, (box.max[1] - box.min[1]) / 2, (box.max[2] - box.min[2]) / 2]
  const back = norm(dir)
  const right = norm(cross([0, 1, 0], back))
  const up = cross(back, right)
  const d = Math.max(extent(half, right) / TAN_H, extent(half, up) / TAN_V) / fill + extent(half, back)
  return { target: centreOf(box), dir, distance: Math.max(minDistance, Number(d.toFixed(3))), smooth: FLIGHT_SMOOTH }
}

/** the narrower field of view of the portrait reference (the horizontal one on a phone), radians */
export const MIN_FOV = 2 * Math.atan(TAN_H)

export interface Sphere {
  center: Vec3
  radius: number
}

/** a sphere about the points' box centre that holds every point (plus `pad`) */
export function sphereOf(points: readonly Vec3[], pad = 0): Sphere {
  const center = centreOf(boxOf(points))
  let r = 0
  for (const p of points) r = Math.max(r, Math.hypot(p[0] - center[0], p[1] - center[1], p[2] - center[2]))
  return { center, radius: r + pad }
}

/**
 * A camera that holds a whole sphere in the portrait reference (B's rule for the baby:
 * `radius / sin(min(fovY, fovX) / 2)`), using `fill` of the narrower side, looking from `dir`.
 */
export function frameSphere(sphere: Sphere, dir: Vec3, fill = 1, minDistance = 0.3): CameraSpec {
  const d = sphere.radius / Math.sin(MIN_FOV / 2) / fill
  return { target: [...sphere.center] as Vec3, dir: norm(dir), distance: Math.max(minDistance, Number(d.toFixed(3))), smooth: FLIGHT_SMOOTH }
}

/** the unit vector of a weighted sum of directions (zero-length ones are skipped) */
export function blend(...parts: [Vec3, number][]): Vec3 {
  const out: Vec3 = [0, 0, 0]
  for (const [v, w] of parts) {
    const l = Math.hypot(v[0], v[1], v[2])
    if (l < 1e-9) continue
    for (let i = 0; i < 3; i++) out[i] += (v[i] / l) * w
  }
  return norm(out)
}

/** a numeric camera target of the non-pregnant body moved to where it sits at `week` (BUILD_PLAN 5.4) */
export function displaced(camera: CameraSpec, week: number): CameraSpec {
  return typeof camera.target === 'string' ? camera : { ...camera, target: deformPoint(camera.target, week) }
}

// ---------------------------------------------------------------------------------------------
// where things are, for framing body-question beats
// ---------------------------------------------------------------------------------------------

/**
 * Bounding boxes of the organs that have a mesh, in the non-pregnant body (scene units), read once
 * from public/models/anatomy.gltf.json (node bounds). Procedural organs are absent: a beat led by
 * one of them falls back to the camera's own organ framing.
 */
const ORGAN_BOXES: Partial<Record<MaternalOrganId, [Vec3, Vec3]>> = {
  heart: [[-0.36, 0.34, -0.43], [0.79, 1.4, 0.67]],
  aorta: [[-0.82, -2.38, -0.62], [0.87, 2.35, 0.29]],
  venaCava: [[-0.34, -2.39, -0.16], [0.28, 2.11, 0.23]],
  splenicVein: [[-0.12, -1.07, -0.25], [0.96, -0.45, 0.41]],
  gutArteries: [[-0.02, -1.96, -0.27], [0.86, -0.39, 0.43]],
  renalVessels: [[-0.66, -1.09, -0.31], [0.53, -0.75, 0.23]],
  pulmonaryArteries: [[-1.24, -0.16, -0.87], [1.23, 2.17, 0.75]],
  pulmonaryVeins: [[-1.24, -0.16, -0.88], [1.24, 2.19, 0.61]],
  spleen: [[0.42, -0.79, -0.62], [1.16, 0.05, 0.38]],
  jaw: [[-0.51, 2.86, -0.11], [0.5, 3.66, 0.69]],
  esophagus: [[-0.1, 0.16, -0.47], [0.16, 2.67, -0.02]],
  stomach: [[-0.28, -0.88, -0.3], [1.14, 0.32, 0.86]],
  duodenum: [[-0.64, -1.47, -0.05], [0.56, -0.49, 0.5]],
  jejunum: [[-0.82, -1.9, -0.02], [0.96, -0.94, 0.73]],
  ileum: [[-0.84, -3.18, 0.06], [1.04, -1.68, 0.65]],
  colon: [[-1.07, -3.04, -0.48], [1.11, -0.63, 0.79]],
  rectum: [[-0.22, -3.94, -0.85], [0.21, -2.62, -0.24]],
  liver: [[-1.18, -1.2, -0.68], [0.81, 0.54, 0.83]],
  gallbladder: [[-0.73, -0.91, 0.19], [-0.37, -0.45, 0.63]],
  pancreas: [[-0.52, -1.28, 0], [0.6, -0.56, 0.39]],
  lungs: [[-1.28, -0.35, -0.93], [1.25, 2.23, 0.87]],
  trachea: [[-1.2, -0.25, -0.85], [1.24, 2.67, 0.71]],
  kidneys: [[-0.96, -1.5, -0.65], [0.85, -0.32, -0.12]],
  ureters: [[-0.76, -3.37, -0.58], [0.7, -0.49, 0.16]],
  bladder: [[-0.37, -3.61, -0.54], [0.36, -3.09, 0.29]],
  adrenals: [[-0.59, -0.8, -0.55], [0.5, -0.18, -0.21]],
}

/**
 * Pregnancy parts that pregnancyLayout() does not place (B draws them; their positions are not in
 * the contract yet). Approximate centre and half size in the non-pregnant body, moved with the
 * displacement field. Change request to B: export these with the layout.
 */
const CONTEXT_PART_BOXES: Partial<Record<PregnancyPartId, { c: Vec3; half: Vec3 }>> = {
  diaphragm: { c: [0, 0.15, -0.05], half: [1.15, 0.35, 0.85] },
  spine: { c: [0, -1.3, -0.72], half: [0.22, 1.1, 0.18] },
  pelvis: { c: [0, -2.9, -0.3], half: [1.05, 0.55, 0.65] },
}

const LAYOUT_BOXES: Partial<Record<PregnancyPartId, (L: PregnancyLayout) => Box>> = {
  uterus: (L) => boxAround(L.uterus.center, L.uterus.radii),
  placenta: (L) => boxAround(L.placenta.center, [L.placenta.radius, L.placenta.radius, L.placenta.radius]),
  fetus: (L) => boxAround(L.fetus.center, [L.fetus.length * 0.5, L.fetus.length * 0.5, L.fetus.length * 0.5]),
  cord: (L) => boxOf(samplePath(L.cord)),
  uterineArteries: (L) => boxOf([...samplePath(L.uterineArteries[0]), ...samplePath(L.uterineArteries[1])]),
}

/** an organ's box in the non-pregnant body (before displacement), or null for a procedural organ */
export function organBox(id: MaternalOrganId): Box | null {
  const b = ORGAN_BOXES[id]
  return b ? { min: b[0], max: b[1] } : null
}

/** where a scene target sits at `week`, or null when only the runtime knows (procedural organs) */
export function targetBox(id: SceneTargetId, L: PregnancyLayout, week: number): Box | null {
  const fromLayout = LAYOUT_BOXES[id as PregnancyPartId]
  if (fromLayout) return fromLayout(L)
  const organ = ORGAN_BOXES[id as MaternalOrganId]
  const ctx = CONTEXT_PART_BOXES[id as PregnancyPartId]
  const raw = organ ? { c: centreOf({ min: organ[0], max: organ[1] }), half: organ[1].map((v, i) => (v - organ[0][i]) / 2) as Vec3 } : ctx
  return raw ? boxAround(deformPoint(raw.c, week), raw.half) : null
}
