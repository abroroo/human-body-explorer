/**
 * Stage parameters -> the baby's soft primitives, joints and part points, in its own frame:
 * +Y toward the head, +Z the belly (front), +X its left side; 1 unit = its crown-rump length;
 * origin at the centre of the belly. Pure, deterministic, no three.js (the mesher worker uses it).
 */
import type { Vec3 } from '../../core/types'
import { BABY_PARTS, type BabyPart } from '../../shared/types'
import { deg, vadd, vcross, vdot, vlen, vmad, vnorm, vscale, vsub } from '../math'
import type { ArmPose, FetusStage, LegPose } from './stages'

/** Soft primitives, unioned in this order (each blends into everything before it with its k). */
export const PRIM_IDS = [
  'rump', 'belly', 'chest', 'neck', 'head', 'face', 'nose',
  'upperArmL', 'foreArmL', 'handL', 'upperArmR', 'foreArmR', 'handR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR',
] as const
export type PrimId = (typeof PRIM_IDS)[number]

/** An ellipsoid (centre, orthonormal axes, radii) or a round cone (a -> b, radii r1 -> r2). */
export type Prim =
  | { kind: 'ell'; c: Vec3; ex: Vec3; ey: Vec3; ez: Vec3; r: Vec3; k: number }
  | { kind: 'cone'; a: Vec3; b: Vec3; r1: number; r2: number; side: Vec3; k: number }

/** Idle-motion channels: rotations about a pivot (breath scales about the chest instead). */
export const MOTION_IDS = ['head', 'armL', 'armR', 'breath', 'legL', 'legR', 'kneeL', 'kneeR'] as const
export type MotionId = (typeof MOTION_IDS)[number]

export interface Skeleton {
  prims: Prim[]
  pivots: Record<MotionId, Vec3>
  axes: Record<MotionId, Vec3>
  parts: Record<BabyPart, Vec3>
  /** on the belly, just under the skin, where the cord enters */
  umbilicus: Vec3
  /** outward direction of the belly at the umbilicus */
  umbilicalDir: Vec3
  /** closed eyes: inner and outer corner of the left then the right eye (approximate, the mesher projects them) */
  eyes: [Vec3, Vec3, Vec3, Vec3]
  crown: Vec3
  rump: Vec3
  /** middle of the body's bounding box (the curled body's mass sits in front of the belly) */
  middle: Vec3
  /** half extents of that box */
  extent: Vec3
}

/** Rodrigues rotation of v about unit axis k by angle a (radians). */
export function rotate(v: Vec3, k: Vec3, a: number): Vec3 {
  const c = Math.cos(a), s = Math.sin(a)
  const kv = vcross(k, v)
  const d = vdot(k, v) * (1 - c)
  return [v[0] * c + kv[0] * s + k[0] * d, v[1] * c + kv[1] * s + k[1] * d, v[2] * c + kv[2] * s + k[2] * d]
}

const X: Vec3 = [1, 0, 0]

interface Spine {
  at(s: number): Vec3
  tangent(s: number): Vec3
  front(s: number): Vec3
}

/** The spine: a circular arc in the YZ plane from the rump (s = 0) to the neck (s = 1), back convex. */
function spineArc(len: number, curlDeg: number): Spine {
  const th = deg(curlDeg)
  const phi = (s: number) => -th / 2 + th * s
  const straight = Math.abs(th) < 1e-4
  const rho = straight ? 0 : len / th
  const p0 = -th / 2
  return {
    at: (s) => (straight ? [0, len * s, 0] : [0, rho * (Math.sin(phi(s)) - Math.sin(p0)), -rho * (Math.cos(phi(s)) - Math.cos(p0))]),
    tangent: (s) => [0, Math.cos(phi(s)), Math.sin(phi(s))],
    front: (s) => [0, -Math.sin(phi(s)), Math.cos(phi(s))],
  }
}

function ell(c: Vec3, ey: Vec3, ez: Vec3, r: Vec3, k: number): Prim {
  const y = vnorm(ey)
  const z = vnorm(vsub(ez, vscale(y, vdot(ez, y))))
  return { kind: 'ell', c, ex: vcross(y, z), ey: y, ez: z, r, k }
}

interface Limb {
  root: Vec3
  mid: Vec3
  end: Vec3
  tip: Prim
  hinge: Vec3
  dirs: [Vec3, Vec3, Vec3]
}

/**
 * One arm or leg. `down` and `front` are the torso's local axes at the root; `side` is +1 for the
 * baby's left, -1 for its right. Flexion turns the limb forward, the middle joint bends it
 * (elbows forward, knees back), the end joint tilts the hand or foot.
 */
function limb(
  root: Vec3,
  down: Vec3,
  front: Vec3,
  side: number,
  pose: { flex: number; abd: number; twist: number },
  bend: number,
  endBend: number,
  lens: [number, number],
  tipSize: [number, number, number],
  tipOffset: number,
  k: number,
): Limb {
  let d = rotate(down, front, side * deg(pose.abd))
  let hinge = rotate(X, front, side * deg(pose.abd))
  d = rotate(d, X, -deg(pose.flex))
  hinge = rotate(hinge, X, -deg(pose.flex))
  hinge = vnorm(rotate(hinge, d, side * deg(pose.twist)))
  const mid = vmad(root, d, lens[0])
  const d2 = rotate(d, hinge, bend)
  const end = vmad(mid, d2, lens[1])
  const d3 = rotate(d2, hinge, endBend)
  const tipC = vmad(end, d3, tipSize[1] * tipOffset)
  // a hand is wide across the hinge; a foot is wide across it too, and long along d3
  const tip = ell(tipC, d3, vcross(hinge, d3), [tipSize[0], tipSize[1], tipSize[2]], k)
  return { root, mid, end, tip, hinge, dirs: [d, d2, d3] }
}

const armArgs = (p: ArmPose) => ({ flex: p.flex, abd: p.abd, twist: p.twist })
const legArgs = (p: LegPose) => ({ flex: p.flex, abd: p.abd, twist: p.twist })

/** Builds the skeleton of a stage (raw units), then scales it to crown-rump 1 and centres the belly. */
export function buildSkeleton(st: FetusStage): Skeleton {
  const sp = spineArc(st.spine.len, st.spine.curl)
  const b = st.blend
  const frame = (s: number) => ({ p: sp.at(s), t: sp.tangent(s), f: sp.front(s) })

  // torso
  const R = frame(0.1), B = frame(0.45), C = frame(0.8), N = frame(1)
  const rumpC = vmad(R.p, R.f, st.rump[2] * 0.3)
  const bellyC = vmad(B.p, B.f, st.belly[2] * 0.42)
  const chestC = vmad(C.p, C.f, st.chest[2] * 0.3)
  const rump = ell(rumpC, R.t, R.f, [st.rump[0], st.rump[1], st.rump[2]], 0)
  const belly = ell(bellyC, B.t, B.f, [st.belly[0], st.belly[1], st.belly[2]], b * 1.4)
  const chest = ell(chestC, C.t, C.f, [st.chest[0], st.chest[1], st.chest[2]], b * 1.4)

  // neck and head
  const neckDir = rotate(N.t, X, deg(st.head.flex) * 0.35)
  const neckA = vmad(N.p, N.f, st.neck.r * 0.25)
  const neckB = vmad(neckA, neckDir, st.neck.len + st.head.r * 0.2)
  const neck: Prim = { kind: 'cone', a: neckA, b: neckB, r1: st.neck.r * 1.15, r2: st.neck.r, side: X, k: b }
  const up = rotate(N.t, X, deg(st.head.flex))
  let fwd = rotate(N.f, X, deg(st.head.flex))
  fwd = rotate(fwd, up, deg(st.head.turn))
  const hr = st.head.r
  const headC = vmad(vmad(neckB, up, hr * 0.72), fwd, -hr * 0.06)
  const head = ell(headC, up, fwd, [hr * st.head.wide, hr, hr * st.head.long], b)
  // the lower face (cheeks, mouth, chin) hangs below the front of the cranium and stands a little
  // proud of it; the nose sits on its upper front, just past the cranium's surface at that height
  const fr = hr * st.face.r
  const faceC = vmad(vmad(headC, fwd, hr * st.face.fwd), up, -hr * st.face.down)
  const face = ell(faceC, up, fwd, [fr * 1.12, fr * 0.86, fr * 0.84], b * 0.9)
  const ns = hr * Math.max(st.nose, 0.02)
  const noseH = -0.3
  const headFront = st.head.long * Math.sqrt(1 - noseH * noseH)
  const noseC = vmad(vmad(headC, fwd, hr * (headFront - 0.04) + ns * 0.2), up, hr * noseH)
  const nose = ell(noseC, up, fwd, [ns * 0.95, ns * 0.9, ns * 0.85], b * 0.22)

  // arms
  const arm = (side: number, pose: ArmPose) => {
    const root = vadd(vmad(vmad(chestC, X, side * st.chest[0] * 0.8), C.t, st.chest[1] * 0.42), vscale(C.f, -st.chest[2] * 0.12))
    return limb(root, vscale(C.t, -1), C.f, side, armArgs(pose), -deg(pose.elbow), -deg(pose.wrist), [st.arm.upper, st.arm.fore], st.arm.hand, 0.85, b * 0.7)
  }
  const aL = arm(1, st.arm.L), aR = arm(-1, st.arm.R)
  const armPrims = (a: Limb): Prim[] => [
    { kind: 'cone', a: a.root, b: a.mid, r1: st.arm.r, r2: st.arm.r * 0.86, side: a.hinge, k: b * 0.85 },
    { kind: 'cone', a: a.mid, b: a.end, r1: st.arm.r * 0.86, r2: st.arm.wristR, side: a.hinge, k: b * 0.75 },
    a.tip,
  ]

  // legs
  const leg = (side: number, pose: LegPose) => {
    const root = vadd(vmad(vmad(rumpC, X, side * st.rump[0] * 0.6), R.t, -st.rump[1] * 0.05), vscale(R.f, st.rump[2] * 0.3))
    return limb(root, vscale(R.t, -1), R.f, side, legArgs(pose), deg(pose.knee), -deg(pose.ankle), [st.leg.thigh, st.leg.shin], st.leg.foot, 0.6, b * 0.65)
  }
  const lL = leg(1, st.leg.L), lR = leg(-1, st.leg.R)
  const legPrims = (l: Limb): Prim[] => [
    { kind: 'cone', a: l.root, b: l.mid, r1: st.leg.r, r2: st.leg.r * 0.8, side: l.hinge, k: b * 1.0 },
    { kind: 'cone', a: l.mid, b: l.end, r1: st.leg.r * 0.8, r2: st.leg.ankleR, side: l.hinge, k: b * 0.85 },
    l.tip,
  ]

  const prims: Prim[] = [rump, belly, chest, neck, head, face, nose, ...armPrims(aL), ...armPrims(aR), ...legPrims(lL), ...legPrims(lR)]

  // crown-rump: from the bottom of the rump to the far side of the head (however curled)
  const rumpPt = vmad(rumpC, R.t, -st.rump[1])
  const crown = vmad(headC, vnorm(vsub(headC, rumpPt)), hr * st.head.long)
  const scale = 1 / Math.max(1e-6, vlen(vsub(crown, rumpPt)))
  const origin = bellyC
  const P = (p: Vec3): Vec3 => vscale(vsub(p, origin), scale)

  const parts: Record<BabyPart, Vec3> = Object.fromEntries(BABY_PARTS.map((p) => [p, P(bellyC)])) as Record<BabyPart, Vec3>
  parts.brain = P(vmad(headC, up, hr * 0.18))
  parts.eyes = P(vmad(vmad(headC, fwd, hr * st.head.long * 0.78), up, -hr * 0.1))
  parts.spinalCord = P(vmad(B.p, B.f, -st.belly[2] * 0.05))
  parts.heart = P(vmad(vmad(chestC, C.f, st.chest[2] * 0.15), X, st.chest[0] * 0.18))
  parts.lungs = P(vmad(chestC, X, -st.chest[0] * 0.42))
  parts.liver = P(vmad(vmad(bellyC, B.t, st.belly[1] * 0.35), X, -st.belly[0] * 0.3))
  parts.thyroid = P(vmad(vmad(neckA, neckDir, st.neck.len * 0.5), vcross(neckDir, X), -st.neck.r * 0.45))
  parts.bones = P(vmad(lL.root, lL.dirs[0], st.leg.thigh * 0.5))
  parts.muscles = P(vmad(aL.root, aL.dirs[0], st.arm.upper * 0.5))
  parts.fat = P(vmad(bellyC, B.f, st.belly[2] * 0.75))
  parts.blood = P(vmad(vmad(chestC, C.f, st.chest[2] * 0.1), C.t, -st.chest[1] * 0.3))

  const umbDir = vnorm(rotate(B.f, X, deg(12)))
  const umbilicus = P(vmad(bellyC, umbDir, st.belly[2] * 0.92))

  // closed eyes: a short line each side, a little below the middle of the head's front
  const eyeAt = (side: number, outer: boolean): Vec3 => {
    const a = outer ? 0.5 : 0.22
    const h = outer ? -0.17 : -0.12
    // vcross(up, fwd) points to the baby's left (+X)
    const dir = vnorm(vadd(vadd(vscale(fwd, st.head.long), vscale(vcross(up, fwd), side * a * 1.2)), vscale(up, h)))
    return P(vmad(headC, dir, hr * st.head.long * 0.98))
  }

  const pivots: Record<MotionId, Vec3> = {
    head: P(neckA),
    armL: P(aL.root),
    armR: P(aR.root),
    breath: P(chestC),
    legL: P(lL.root),
    legR: P(lR.root),
    kneeL: P(lL.mid),
    kneeR: P(lR.mid),
  }
  const axes: Record<MotionId, Vec3> = {
    head: X,
    armL: aL.hinge,
    armR: aR.hinge,
    breath: C.f,
    legL: lL.hinge,
    legR: lR.hinge,
    kneeL: lL.hinge,
    kneeR: lR.hinge,
  }

  const scaled = prims.map((p): Prim =>
    p.kind === 'ell'
      ? { ...p, c: P(p.c), r: vscale(p.r, scale), k: p.k * scale }
      : { ...p, a: P(p.a), b: P(p.b), r1: p.r1 * scale, r2: p.r2 * scale, k: p.k * scale },
  )

  const lo: Vec3 = [Infinity, Infinity, Infinity], hi: Vec3 = [-Infinity, -Infinity, -Infinity]
  for (const p of scaled) {
    const pts: [Vec3, number][] = p.kind === 'ell' ? [[p.c, Math.max(...p.r)]] : [[p.a, p.r1], [p.b, p.r2]]
    for (const [c, r] of pts)
      for (let a = 0; a < 3; a++) {
        lo[a] = Math.min(lo[a], c[a] - r)
        hi[a] = Math.max(hi[a], c[a] + r)
      }
  }

  return {
    middle: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2],
    extent: [(hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2, (hi[2] - lo[2]) / 2],
    prims: scaled,
    pivots,
    axes,
    parts,
    umbilicus,
    umbilicalDir: umbDir,
    eyes: [eyeAt(1, false), eyeAt(1, true), eyeAt(-1, false), eyeAt(-1, true)],
    crown: P(crown),
    rump: P(rumpPt),
  }
}
