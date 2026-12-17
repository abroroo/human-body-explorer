import { Path3 } from '../core/paths'
import type { Vec3 } from '../core/types'
import { BABY_PARTS, type BabyPart, type PregnancyLayout, type SkeletalAnchors } from '../shared/types'
import { clampWeek } from '../shared/week'
import {
  ARTERY_CONTROLS,
  ARTERY_LINES,
  ARTERY_ORIGIN_U,
  arteryControls,
  arteryRadius,
  CORD_CONTROLS,
  cordControls,
  cordRadius,
  fetusPartWorld,
  fetusPose,
  fetusToWorld,
  placentaFrame,
  rotateInto,
  stageSkeleton,
} from './pose'
import { displace, newFieldState, updateFieldState } from './field'
import { DIAPHRAGM_ANCHOR, PELVIS_ANCHOR, SPINE_ANCHOR, SPINE_POINTS } from './skeletal'
import { fundusOf, uterusShape } from './uterus'

/**
 * Where the pregnancy structures sit at a week (shared/types.ts PregnancyLayout), in pregnant
 * space. Pure and deterministic; memoized by week to 0.01. The renderer draws the same curves from
 * the same control points (pose.ts), so C's particles run exactly inside B's meshes.
 */
const memo = new Map<string, PregnancyLayout>()

/** Path3.spline through flat control points (same curve the renderer sweeps: Catmull-Rom, tension 0.5). */
function spline(ctrl: ArrayLike<number>, n: number, radius: number): Path3 {
  const pts: Vec3[] = []
  for (let i = 0; i < n; i++) pts.push([ctrl[i * 3], ctrl[i * 3 + 1], ctrl[i * 3 + 2]])
  return Path3.spline(pts, radius, 0.02)
}

export function pregnancyLayout(week: number): PregnancyLayout {
  const w = clampWeek(week)
  const key = w.toFixed(2)
  const hit = memo.get(key)
  if (hit) return hit

  const u = uterusShape(w)
  const pf = placentaFrame(w, undefined, u)
  const fp = fetusPose(w, undefined, u)

  const cord = spline(cordControls(w, new Float32Array(CORD_CONTROLS * 3)), CORD_CONTROLS, cordRadius(w))
  const artery = (side: -1 | 1) => spline(arteryControls(w, side, new Float32Array(ARTERY_CONTROLS * 3)), ARTERY_CONTROLS, arteryRadius(w))

  const parts = Object.fromEntries(
    BABY_PARTS.map((p) => {
      const out: Vec3 = [0, 0, 0]
      fetusPartWorld(fp, p, out)
      return [p, out]
    }),
  ) as Record<BabyPart, Vec3>
  const umbilicus: Vec3 = [0, 0, 0]
  fetusToWorld(fp, stageSkeleton(fp.a).umbilicus, stageSkeleton(fp.b).umbilicus, umbilicus)

  const layout: PregnancyLayout = {
    week: w,
    uterus: { center: [...u.c] as Vec3, radii: [u.rx, (u.rTop + u.rBot) / 2, u.rz], fundus: fundusOf(u) },
    placenta: { center: [...pf.center] as Vec3, normal: [...pf.inward] as Vec3, radius: pf.radius },
    uterineArteries: [artery(-1), artery(1)],
    uterineArteryOrigins: [
      { line: ARTERY_LINES[0], u: ARTERY_ORIGIN_U },
      { line: ARTERY_LINES[1], u: ARTERY_ORIGIN_U },
    ],
    cord,
    fetus: { center: [...fp.middle] as Vec3, length: fp.length, umbilicus, parts },
    skeletal: skeletalAnchors(w),
  }
  if (memo.size > 400) memo.clear()
  memo.set(key, layout)
  return layout
}

/** Points on the diaphragm, spine and pelvis at a week (shared/types.ts SkeletalAnchors), also in PregnancyLayout.skeletal. */
const anchorMemo = new Map<string, SkeletalAnchors>()

export function skeletalAnchors(week: number): SkeletalAnchors {
  const w = clampWeek(week)
  const key = w.toFixed(2)
  const hit = anchorMemo.get(key)
  if (hit) return hit
  const st = updateFieldState(newFieldState(), w)
  // the diaphragm rises with the organs (anchors only, as its mesh does); the bones never move
  const lift = (p: Vec3): Vec3 => displace(st, p[0], p[1], p[2], [0, 0, 0], false) as Vec3
  const out: SkeletalAnchors = {
    diaphragm: lift(DIAPHRAGM_ANCHOR),
    diaphragmTop: lift([-0.55, 0.52, 0.08]),
    spine: [...SPINE_ANCHOR] as Vec3,
    spineTop: [...SPINE_POINTS.top] as Vec3,
    spineBottom: [...SPINE_POINTS.bottom] as Vec3,
    pelvis: [...PELVIS_ANCHOR] as Vec3,
    pelvicInlet: [0, -2.95, 0.0],
  }
  if (anchorMemo.size > 400) anchorMemo.clear()
  anchorMemo.set(key, out)
  return out
}

/** What a camera needs to frame the whole baby (C, A): a sphere around it and which way it faces. */
export interface FetusBounds {
  /** middle of the baby's body (the same point as PregnancyLayout.fetus.center) */
  center: Vec3
  /** radius of a sphere holding the whole curled body, folded limbs included */
  radius: number
  /** unit direction the face looks (frame the baby from here for a 3/4 view of its face) */
  face: Vec3
  /** unit direction from the body toward the head */
  head: Vec3
}

const boundsMemo = new Map<string, FetusBounds>()

/**
 * Framing data for the baby at a week. To fit it on screen, put the camera at
 * `center + dir * radius / sin(min(fovY, fovX) / 2)` (fovX from the aspect on a portrait phone),
 * with `dir` near `face` (plus a little up) for a tender 3/4 view.
 */
export function fetusBounds(week: number): FetusBounds {
  const w = clampWeek(week)
  const key = w.toFixed(2)
  const hit = boundsMemo.get(key)
  if (hit) return hit
  const fp = fetusPose(w)
  const a = stageSkeleton(fp.a), b = stageSkeleton(fp.b)
  const ext = [0, 1, 2].map((i) => a.extent[i] + (b.extent[i] - a.extent[i]) * fp.t)
  const dir = (pa: Vec3, pb: Vec3): Vec3 => {
    const out: Vec3 = [0, 0, 0]
    rotateInto(fp.quat, pa[0] + (pb[0] - pa[0]) * fp.t, pa[1] + (pb[1] - pa[1]) * fp.t, pa[2] + (pb[2] - pa[2]) * fp.t, out)
    const l = Math.hypot(...out) || 1
    return [out[0] / l, out[1] / l, out[2] / l]
  }
  const ha = a.prims[4], hb = b.prims[4]
  const face = ha.kind === 'ell' && hb.kind === 'ell' ? dir(ha.ez, hb.ez) : dir([0, 0, 1], [0, 0, 1])
  const head = dir(a.crown, b.crown)
  const out: FetusBounds = { center: [...fp.middle] as Vec3, radius: Math.hypot(ext[0], ext[1], ext[2]) * fp.length * 1.02, face, head }
  if (boundsMemo.size > 400) boundsMemo.clear()
  boundsMemo.set(key, out)
  return out
}
