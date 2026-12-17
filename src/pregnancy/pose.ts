/**
 * Where the pregnancy structures sit at a week: the baby's pose, the placenta's frame, and the
 * control points of the cord and the uterine arteries. Pure functions of the week, shared by the
 * contract layout (layout.ts, which wraps them in Path3s) and the renderer (which sweeps tubes
 * along the same curves every frame without allocating). Inputs: data/growth.ts, fetus/stages.ts
 * and the content's sizes and head-down week (workstream E).
 */
import * as THREE from 'three'
import { SCENE_FACTS, WEEKS } from '../content'
import { line } from '../core/centerlines'
import type { Vec3 } from '../core/types'
import { KEY_WEEKS, type BabyPart, type KeyWeek } from '../shared/types'
import { stageBlend } from '../shared/week'
import {
  ARTERY_ROWS,
  CORD_ROWS,
  CRL_PER_CROWN_HEEL,
  EARLY_GROWTH,
  FETUS_FIT_ROWS,
  FETUS_POSE_ROWS,
  HEAD_DOWN_TURN,
  PLACENTA_ROWS,
  PLACENTA_SITE,
  SAC_ROWS,
} from './data/growth'
import { buildSkeleton, type MotionId, type Skeleton } from './fetus/skeleton'
import { FETUS_STAGES } from './fetus/stages'
import { lerp, monotone, quatFromYXZ, smoothstep, vnorm, weekTable } from './math'
import { eggCoords, eggNormal, eggPoint, newUterusShape, uterusShape, type UterusShape } from './uterus'

// --- the baby ----------------------------------------------------------------------------------

/** Skeletons of the key stages (memo of a pure function). */
const SKELETONS = new Map<KeyWeek, Skeleton>()
export function stageSkeleton(w: KeyWeek): Skeleton {
  let s = SKELETONS.get(w)
  if (!s) {
    s = buildSkeleton(FETUS_STAGES[w])
    SKELETONS.set(w, s)
  }
  return s
}

/** Real crown-rump length (cm) at a key week from the content's size, by its measure. */
function contentCrownRumpCm(w: KeyWeek): number {
  const s = WEEKS[w].size
  return s.measure === 'crownRump' ? s.lengthCm : s.lengthCm * CRL_PER_CROWN_HEEL
}

const fitAt = weekTable(FETUS_FIT_ROWS)
const earlyAt = weekTable(EARLY_GROWTH)

/**
 * The longest drawn length at which the curled baby of key week `w` stays inside the uterus's
 * inner wall (with a small gap), found by bisection over points on its soft primitives. A pure
 * function of the tables: it only makes sure no row combination pokes the baby through the wall.
 */
function longestFitting(w: KeyWeek): number {
  const u = uterusShape(w, newUterusShape())
  const sk = stageSkeleton(w)
  const pose = fetusPoseRaw(w, newFetusPose(), u)
  // sample the surface of every primitive
  const pts: number[] = []
  const dirs: Vec3[] = []
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 12; j++) {
      const th = ((i + 0.5) / 6) * Math.PI, ph = (j / 12) * Math.PI * 2
      dirs.push([Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)])
    }
  for (const p of sk.prims) {
    const spheres: [Vec3, number][] = p.kind === 'cone' ? [[p.a, p.r1], [p.b, p.r2], [[(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2], (p.r1 + p.r2) / 2]] : []
    for (const d of dirs) {
      if (p.kind === 'ell') {
        for (let a = 0; a < 3; a++) pts.push(p.c[a] + (p.ex[a] * d[0] * p.r[0] + p.ey[a] * d[1] * p.r[1] + p.ez[a] * d[2] * p.r[2]))
      } else for (const [c, r] of spheres) for (let a = 0; a < 3; a++) pts.push(c[a] + d[a] * r)
    }
  }
  const inner = newUterusShape()
  Object.assign(inner, u, { c: u.c, rx: u.rx - u.wall * 1.6, rTop: u.rTop - u.wall * 1.6, rBot: u.rBot - u.wall * 1.6, rz: u.rz - u.wall * 1.6 })
  const q: Vec3 = [0, 0, 0], o: Vec3 = [0, 0, 0]
  const fits = (L: number) => {
    const m = sk.middle
    for (let i = 0; i < pts.length; i += 3) {
      rotateInto(pose.quat, (pts[i] - m[0]) * L, (pts[i + 1] - m[1]) * L, (pts[i + 2] - m[2]) * L, o)
      if (eggCoords(inner, o[0] + pose.middle[0], o[1] + pose.middle[1], o[2] + pose.middle[2], q) > 1) return false
    }
    return true
  }
  let lo = 0, hi = 6
  for (let it = 0; it < 30; it++) {
    const mid = (lo + hi) / 2
    if (fits(mid)) lo = mid
    else hi = mid
  }
  return lo
}

/** Drawn crown-rump length (scene units) through the key weeks, smooth in between (built on first use). */
let drawn: ((w: number) => number) | null = null
const drawnLength = (w: number) =>
  (drawn ??= monotone(
    [...KEY_WEEKS],
    KEY_WEEKS.map((k) => Math.min((contentCrownRumpCm(k) / 10) * fitAt(k).fit, longestFitting(k))),
  ))(w)
export function fetusLength(week: number): number {
  if (week >= KEY_WEEKS[0]) return drawnLength(week)
  return drawnLength(KEY_WEEKS[0]) * earlyAt(week).k
}

/** The week the content says most babies are head down; if E drops it, they turn by the last key week. */
export const HEAD_DOWN_WEEK = SCENE_FACTS.headDown?.fromWeek ?? KEY_WEEKS[KEY_WEEKS.length - 1]

export interface FetusPose {
  /** the mesh origin (the baby's belly) */
  center: Vec3
  /** the middle of the baby's body: where it lies in the uterus */
  middle: Vec3
  /** baby frame to the mother's: unit quaternion x, y, z, w */
  quat: [number, number, number, number]
  /** drawn crown-rump length = the baby's scale */
  length: number
  a: KeyWeek
  b: KeyWeek
  t: number
  /** 0 head up .. 1 head down */
  turn: number
}

export const newFetusPose = (): FetusPose => ({ center: [0, 0, 0], middle: [0, 0, 0], quat: [0, 0, 0, 1], length: 1, a: 8, b: 8, t: 0, turn: 0 })

const poseRows = weekTable(FETUS_POSE_ROWS)
const poseScratch = {} as ReturnType<typeof poseRows>
const uScratch = newUterusShape()

/** Orientation, stage blend and middle point (no length): what the fit needs. */
function fetusPoseRaw(week: number, out: FetusPose, u: UterusShape): FetusPose {
  const r = poseRows(week, poseScratch)
  const turn = smoothstep(HEAD_DOWN_WEEK - HEAD_DOWN_TURN.weeks, HEAD_DOWN_WEEK, week)
  out.turn = turn
  // lie along the uterus's long axis: lean with its tilt (the lean flips sign as the baby turns over)
  const uterusTilt = (Math.atan2(u.sinT, u.cosT) * 180) / Math.PI
  const q = quatFromYXZ(lerp(HEAD_DOWN_TURN.yawUp, HEAD_DOWN_TURN.yawDown, turn), 180 * turn + r.spin, (uterusTilt + r.lean) * Math.cos(Math.PI * turn))
  out.quat[0] = q[0]
  out.quat[1] = q[1]
  out.quat[2] = q[2]
  out.quat[3] = q[3]
  eggPoint(u, r.ox, r.oy, r.oz, out.middle)
  const sb = stageBlend(week)
  out.a = sb.a
  out.b = sb.b
  out.t = sb.t
  return out
}

export function fetusPose(week: number, out: FetusPose = newFetusPose(), u: UterusShape = uterusShape(week, uScratch)): FetusPose {
  fetusPoseRaw(week, out, u)
  out.length = fetusLength(week)
  const sb = out
  // put the middle of the body (not its belly) where the row says
  const ma = stageSkeleton(sb.a).middle, mb = stageSkeleton(sb.b).middle
  rotateInto(out.quat, -lerp(ma[0], mb[0], sb.t) * out.length, -lerp(ma[1], mb[1], sb.t) * out.length, -lerp(ma[2], mb[2], sb.t) * out.length, out.center)
  out.center[0] += out.middle[0]
  out.center[1] += out.middle[1]
  out.center[2] += out.middle[2]
  return out
}

/** Rotates v by unit quaternion q into out (allocation-free). */
export function rotateInto(q: readonly number[], x: number, y: number, z: number, out: Vec3 | Float32Array, o = 0) {
  const [qx, qy, qz, qw] = q
  const ix = qw * x + qy * z - qz * y
  const iy = qw * y + qz * x - qx * z
  const iz = qw * z + qx * y - qy * x
  const iw = -qx * x - qy * y - qz * z
  out[o] = ix * qw + iw * -qx + iy * -qz - iz * -qy
  out[o + 1] = iy * qw + iw * -qy + iz * -qx - ix * -qz
  out[o + 2] = iz * qw + iw * -qz + ix * -qy - iy * -qx
}

/** A point of the baby's own frame (blended between its two stages) in the mother's frame. */
export function fetusToWorld(pose: FetusPose, la: Vec3, lb: Vec3, out: Vec3 | Float32Array, o = 0) {
  const s = pose.length
  rotateInto(pose.quat, lerp(la[0], lb[0], pose.t) * s, lerp(la[1], lb[1], pose.t) * s, lerp(la[2], lb[2], pose.t) * s, out, o)
  out[o] += pose.center[0]
  out[o + 1] += pose.center[1]
  out[o + 2] += pose.center[2]
}

export function fetusPartWorld(pose: FetusPose, part: BabyPart, out: Vec3 | Float32Array) {
  fetusToWorld(pose, stageSkeleton(pose.a).parts[part], stageSkeleton(pose.b).parts[part], out)
}

export function fetusPivotLocal(pose: FetusPose, id: MotionId, out: Float32Array | Vec3, o = 0) {
  const a = stageSkeleton(pose.a).pivots[id], b = stageSkeleton(pose.b).pivots[id]
  for (let i = 0; i < 3; i++) out[o + i] = lerp(a[i], b[i], pose.t)
}

// --- the placenta ------------------------------------------------------------------------------

const placentaRows = weekTable(PLACENTA_ROWS)
const pScratch = {} as ReturnType<typeof placentaRows>
export const PLACENTA_DIR: Vec3 = vnorm(PLACENTA_SITE)

export interface PlacentaFrame {
  /** on the inner wall, under the middle of the placenta */
  bed: Vec3
  /** into the cavity */
  inward: Vec3
  /** the middle of the lens */
  center: Vec3
  /** where the cord leaves its fetal surface */
  insertion: Vec3
  radius: number
  thickness: number
}

export const newPlacentaFrame = (): PlacentaFrame => ({ bed: [0, 0, 0], inward: [0, 0, 0], center: [0, 0, 0], insertion: [0, 0, 0], radius: 0, thickness: 0 })

export function placentaFrame(week: number, out: PlacentaFrame = newPlacentaFrame(), u: UterusShape = uterusShape(week, uScratch)): PlacentaFrame {
  const r = placentaRows(week, pScratch)
  const [qx, qy, qz] = PLACENTA_DIR
  eggPoint(u, qx, qy, qz, out.bed, u.wall)
  eggNormal(u, qx, qy, qz, out.inward)
  out.inward[0] *= -1
  out.inward[1] *= -1
  out.inward[2] *= -1
  out.radius = r.radius
  out.thickness = r.thickness
  for (let i = 0; i < 3; i++) {
    out.center[i] = out.bed[i] + out.inward[i] * r.thickness * 0.5
    out.insertion[i] = out.bed[i] + out.inward[i] * r.thickness * 0.92
  }
  return out
}

// --- the early sac -----------------------------------------------------------------------------

const sacRows = weekTable(SAC_ROWS)
const sacScratch = {} as ReturnType<typeof sacRows>
/** Centre (written into out), radius and visibility of the early amniotic sac. */
export function sacAt(week: number, out: Vec3 | Float32Array, u: UterusShape = uterusShape(week, uScratch)) {
  const r = sacRows(week, sacScratch)
  eggPoint(u, 0, r.y, 0.05, out)
  return { r: r.r, fade: r.fade }
}

// --- the cord ----------------------------------------------------------------------------------

const cordRows = weekTable(CORD_ROWS)
const cordScratch = {} as ReturnType<typeof cordRows>
export const cordRadius = (week: number) => cordRows(week, cordScratch).r
export const CORD_CONTROLS = 6

const cTmp = new Float32Array(12)
const pfScratch = newPlacentaFrame()
const fpScratch = newFetusPose()

/**
 * The cord's control points (CORD_CONTROLS of them, xyz into out): from the placenta's fetal
 * surface into the cavity, a loose loop, then into the baby's belly at the umbilicus.
 */
export function cordControls(week: number, out: Float32Array | number[]): Float32Array | number[] {
  const u = uterusShape(week, uScratch)
  const pf = placentaFrame(week, pfScratch, u)
  const fp = fetusPose(week, fpScratch, u)
  const slack = cordRows(week, cordScratch).slack
  const L = fp.length
  // umbilicus and the belly's outward direction, in the mother's frame
  const ua = stageSkeleton(fp.a), ub = stageSkeleton(fp.b)
  fetusToWorld(fp, ua.umbilicus, ub.umbilicus, cTmp, 0)
  rotateInto(fp.quat, lerp(ua.umbilicalDir[0], ub.umbilicalDir[0], fp.t), lerp(ua.umbilicalDir[1], ub.umbilicalDir[1], fp.t), lerp(ua.umbilicalDir[2], ub.umbilicalDir[2], fp.t), cTmp, 3)
  const ux = cTmp[0], uy = cTmp[1], uz = cTmp[2]
  const nx = cTmp[3], ny = cTmp[4], nz = cTmp[5]
  const sx = pf.insertion[0], sy = pf.insertion[1], sz = pf.insertion[2]
  // first a little into the cavity from the placenta, last a little out of the belly
  const a = [sx + pf.inward[0] * L * 0.18, sy + pf.inward[1] * L * 0.18, sz + pf.inward[2] * L * 0.18]
  const b = [ux + nx * L * 0.22, uy + ny * L * 0.22, uz + nz * L * 0.22]
  // a loose loop to one side, beside the baby rather than through it
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, mz = (a[2] + b[2]) / 2
  // sideways: perpendicular to the span and to the belly direction
  let px = (b[1] - a[1]) * nz - (b[2] - a[2]) * ny
  let py = (b[2] - a[2]) * nx - (b[0] - a[0]) * nz
  let pz = (b[0] - a[0]) * ny - (b[1] - a[1]) * nx
  const pl = Math.hypot(px, py, pz) || 1
  px /= pl
  py /= pl
  pz /= pl
  const k = slack * L * 0.35
  const pts = [
    sx, sy, sz,
    a[0], a[1], a[2],
    mx + px * k + nx * L * 0.1, my + py * k + ny * L * 0.1, mz + pz * k + nz * L * 0.1,
    b[0] - px * k * 0.4 + nx * L * 0.12, b[1] - py * k * 0.4 + ny * L * 0.12, b[2] - pz * k * 0.4 + nz * L * 0.12,
    ux + nx * L * 0.07, uy + ny * L * 0.07, uz + nz * L * 0.07,
    ux, uy, uz,
  ]
  for (let i = 0; i < pts.length; i++) out[i] = pts[i]
  return out
}

// --- the uterine arteries ----------------------------------------------------------------------

const arteryRows = weekTable(ARTERY_ROWS)
const aScratch = {} as ReturnType<typeof arteryRows>
export const arteryRadius = (week: number) => arteryRows(week, aScratch).r
/** Where each uterine artery leaves its iliac centerline (fraction of the line). */
export const ARTERY_ORIGIN_U = 0.985
export const ARTERY_LINES = ['aortaToRightIliac', 'aortaToLeftIliac'] as const
export const ARTERY_CONTROLS = 9

const eTmp = new Float32Array(3)
const nTmp = new Float32Array(3)
const origin = ARTERY_LINES.map((n) => line(n).at(ARTERY_ORIGIN_U, new THREE.Vector3()))

/**
 * Control points (ARTERY_CONTROLS, xyz into out) of the right (side -1) or left (+1) uterine
 * artery: from the end of the iliac artery down into the pelvis, along the side of the uterus,
 * coiling as it climbs (less as the uterus grows), and across the back wall to the placental bed.
 */
export function arteryControls(week: number, side: -1 | 1, out: Float32Array | number[]): Float32Array | number[] {
  const u = uterusShape(week, uScratch)
  const pf = placentaFrame(week, pfScratch, u)
  const coil = arteryRows(week, aScratch).coil
  const o = origin[side < 0 ? 0 : 1]
  let i = 0
  const put = (x: number, y: number, z: number) => {
    out[i++] = x
    out[i++] = y
    out[i++] = z
  }
  put(o.x, o.y, o.z)
  put(o.x + side * 0.08, o.y - 0.32, o.z - 0.12)
  // on the outside of the wall (a little off it), at egg coordinates q
  const wall = (qx: number, qy: number, qz: number, lift: number, wiggle: number) => {
    const l = Math.hypot(qx, qy, qz)
    eggPoint(u, qx / l, qy / l, qz / l, eTmp)
    eggNormal(u, qx / l, qy / l, qz / l, nTmp)
    put(eTmp[0] + nTmp[0] * lift, eTmp[1] + nTmp[1] * lift + wiggle, eTmp[2] + nTmp[2] * lift)
  }
  wall(side * 0.75, -0.75, -0.2, 0.04, 0)
  wall(side * 0.95, -0.4, -0.15, 0.04 + coil, coil)
  wall(side * 1.0, -0.05, -0.2, 0.04 - coil * 0.5, -coil)
  wall(side * 0.95, 0.3, -0.35, 0.04 + coil, coil)
  wall(side * 0.7, 0.5, -0.65, 0.04, 0)
  // across the back toward the placenta, then into its bed
  const [px, py, pz] = PLACENTA_DIR
  wall(side * 0.35 + px * 0.6, 0.3 + py * 0.6, -0.8 + pz * 0.1, 0.03, 0)
  put(pf.bed[0], pf.bed[1], pf.bed[2])
  return out
}

/** Egg coordinates helper re-exported for tests (is a world point inside the uterus wall?). */
export function insideUterus(u: UterusShape, p: Vec3): number {
  const q: Vec3 = [0, 0, 0]
  return eggCoords(u, p[0], p[1], p[2], q)
}
