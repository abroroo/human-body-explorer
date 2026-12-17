/**
 * Low-detail diaphragm, spine and pelvis (the base model has none). Procedural and stylised,
 * placed from landmarks of this model: the aorta, oesophagus and vena cava lie in front of the
 * spine, the lungs rest on the diaphragm's domes, the liver and stomach sit under them, the
 * rectum lies along the front of the sacrum. Positions are approximate (listed in the PR).
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Vec3 } from '../core/types'
import { catmullRom, smoothstep } from './math'

// =============================================================================================
// Diaphragm
// =============================================================================================

/** Where the diaphragm meets the ribs and spine, going round from the front toward the left. Mirrored. */
const DIAPHRAGM_RIM_LEFT: Vec3[] = [
  [0, -0.02, 0.9],
  [0.45, -0.15, 0.84],
  [0.9, -0.42, 0.6],
  [1.2, -0.62, 0.15],
  [1.2, -0.78, -0.35],
  [0.95, -0.9, -0.7],
  [0.5, -0.95, -0.68],
  [0.2, -0.85, -0.25],
  [0, -0.72, 0.05],
]
/** Heights of the central tendon and the two domes (the right one sits higher, over the liver). */
const DOMES = { center: [0.05, 0.3, 0.08], right: { at: [-0.55, 0.1], height: 0.52, r: [0.42, 0.5] }, left: { at: [0.55, 0.0], height: 0.37, r: [0.36, 0.45] } }

export function diaphragmGeometry(rings = 14, sectors = 64): THREE.BufferGeometry {
  const half = DIAPHRAGM_RIM_LEFT
  // closed loop: left side forward, then the right side back (mirrored)
  const loop: Vec3[] = [...half, ...half.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z] as Vec3)]
  const n = loop.length
  const flat = new Float32Array((n + 3) * 3)
  // wrap the loop for a closed Catmull-Rom: pad one point on each side
  const ctrl = [loop[n - 1], ...loop, loop[0], loop[1]]
  ctrl.forEach((p, i) => flat.set(p, i * 3))
  const rim = new Float32Array(3)
  const pos: number[] = [], dome: number[] = [], idx: number[] = []
  const dy = (x: number, z: number) => {
    const g = (d: typeof DOMES.right) => Math.exp(-(((x - d.at[0]) / d.r[0]) ** 2) - ((z - d.at[1]) / d.r[1]) ** 2)
    return Math.max(DOMES.center[1], DOMES.center[1] + (DOMES.right.height - DOMES.center[1]) * g(DOMES.right), DOMES.center[1] + (DOMES.left.height - DOMES.center[1]) * g(DOMES.left))
  }
  for (let s = 0; s <= sectors; s++) {
    // sample the padded spline between its 2nd and (n+1)th points
    const u = (1 + (n * s) / sectors) / (n + 2)
    catmullRom(flat, n + 3, u, 0.5, rim, 0)
    for (let r = 0; r <= rings; r++) {
      const t = r / rings
      const x = DOMES.center[0] + (rim[0] - DOMES.center[0]) * t
      const z = DOMES.center[2] + (rim[2] - DOMES.center[2]) * t
      const fall = smoothstep(0.5, 1.0, t)
      const y = dy(x, z) * (1 - fall) + rim[1] * fall
      pos.push(x, y, z)
      dome.push(t, s / sectors)
    }
  }
  for (let s = 0; s < sectors; s++)
    for (let r = 0; r < rings; r++) {
      const a = s * (rings + 1) + r, b = a + rings + 1
      idx.push(a, a + 1, b, a + 1, b + 1, b)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aDome', new THREE.Float32BufferAttribute(dome, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** A point on the diaphragm for its label: the front of the left dome. */
export const DIAPHRAGM_ANCHOR: Vec3 = [0.6, 0.22, 0.5]

// =============================================================================================
// Spine
// =============================================================================================

/** Vertebral body centres (y, z) from the top of the neck to the sacrum, with half-width. */
const SPINE: { y: number; z: number; r: number }[] = [
  { y: 3.38, z: -0.27, r: 0.085 },
  { y: 3.0, z: -0.27, r: 0.09 },
  { y: 2.56, z: -0.32, r: 0.1 },
  { y: 2.2, z: -0.44, r: 0.12 },
  { y: 1.6, z: -0.64, r: 0.14 },
  { y: 1.0, z: -0.73, r: 0.15 },
  { y: 0.42, z: -0.63, r: 0.165 },
  { y: -0.25, z: -0.45, r: 0.185 },
  { y: -0.62, z: -0.33, r: 0.2 },
  { y: -1.05, z: -0.22, r: 0.21 },
  { y: -1.5, z: -0.16, r: 0.22 },
  { y: -1.95, z: -0.16, r: 0.225 },
  { y: -2.38, z: -0.25, r: 0.225 },
  { y: -2.62, z: -0.38, r: 0.22 },
]
/** 7 cervical, 12 thoracic, 5 lumbar. */
export const VERTEBRAE = 24

/** One stylised vertebra, unit size: body (radius 1) along +Y, arch and spinous process toward -Z. */
function vertebraGeometry(detail: number): THREE.BufferGeometry {
  const prof: THREE.Vector2[] = []
  const steps = 6
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI
    // a rounded drum: flat top and bottom, soft waist
    prof.push(new THREE.Vector2(0.86 + 0.14 * Math.sin(a) - 0.06 * Math.sin(a) ** 6, -0.42 + 0.84 * (1 - Math.cos(a)) * 0.5))
  }
  prof.unshift(new THREE.Vector2(0, -0.42))
  prof.push(new THREE.Vector2(0, 0.42))
  const body = new THREE.LatheGeometry(prof, detail)
  const spinous = new THREE.CapsuleGeometry(0.2, 1.0, 3, Math.max(5, detail / 2))
  spinous.rotateX(Math.PI / 2 + 0.5)
  spinous.translate(0, -0.25, -1.55)
  const arch = new THREE.TorusGeometry(0.62, 0.17, 5, Math.max(8, detail), Math.PI)
  arch.rotateX(Math.PI / 2)
  arch.rotateZ(Math.PI)
  arch.translate(0, 0, -0.75)
  const tl = new THREE.CapsuleGeometry(0.15, 0.7, 3, Math.max(5, detail / 2))
  tl.rotateZ(Math.PI / 2)
  const tr = tl.clone()
  tl.translate(0.85, 0.05, -0.8)
  tr.translate(-0.85, 0.05, -0.8)
  const parts = [body, spinous, arch, tl, tr].map((g) => {
    const ng = g.index ? g.toNonIndexed() : g
    ng.deleteAttribute('uv')
    return ng
  })
  const merged = mergeGeometries(parts)!
  merged.computeVertexNormals()
  return merged
}

/** Instanced spine: 24 vertebrae and the discs between them, placed along the curve. */
export function spineInstances(detail: number) {
  const vert = vertebraGeometry(detail)
  const disc = new THREE.CylinderGeometry(0.92, 0.92, 1, detail, 1)
  const ctrl = new Float32Array(SPINE.length * 3)
  SPINE.forEach((s, i) => ctrl.set([0, s.y, s.z], i * 3))
  const at = (u: number) => {
    const o = [0, 0, 0]
    catmullRom(ctrl, SPINE.length, u, 0.5, o, 0)
    return new THREE.Vector3(o[0], o[1], o[2])
  }
  const radiusAt = (u: number) => {
    const f = u * (SPINE.length - 1)
    const i = Math.min(SPINE.length - 2, Math.floor(f))
    return SPINE[i].r + (SPINE[i + 1].r - SPINE[i].r) * (f - i)
  }
  // vertebrae are spaced by arc length; each spans 78% of its slot, the disc the rest
  const N = 400
  const cum = [0]
  let prev = at(0)
  for (let i = 1; i <= N; i++) {
    const p = at(i / N)
    cum.push(cum[i - 1] + p.distanceTo(prev))
    prev = p
  }
  const total = cum[N]
  const uAtLen = (s: number) => {
    let i = 0
    while (i < N && cum[i + 1] < s) i++
    return (i + (s - cum[i]) / Math.max(1e-6, cum[i + 1] - cum[i])) / N
  }
  const slot = total / VERTEBRAE
  const vMats: THREE.Matrix4[] = []
  const dMats: THREE.Matrix4[] = []
  const up = new THREE.Vector3(0, 1, 0)
  /** an instance at arc length s, `height` tall in the world; the unit mesh is `unitH` tall */
  const place = (s: number, height: number, unitH: number, scaleR: number, list: THREE.Matrix4[]) => {
    const u = uAtLen(s)
    const p = at(u)
    const t = at(Math.min(1, u + 0.002)).sub(at(Math.max(0, u - 0.002))).normalize()
    // the curve runs downward; point +Y up along it
    if (t.y < 0) t.negate()
    const q = new THREE.Quaternion().setFromUnitVectors(up, t)
    const r = radiusAt(u) * scaleR
    list.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(r, height / unitH, r)))
  }
  for (let i = 0; i < VERTEBRAE; i++) {
    const s0 = i * slot
    place(s0 + slot * 0.4, slot * 0.78, 0.84, 1, vMats)
    if (i < VERTEBRAE - 1) place(s0 + slot * 0.9, slot * 0.22, 1, 0.92, dMats)
  }
  return { vertebra: vert, disc, vertebraMatrices: vMats, discMatrices: dMats }
}

/** A point on the lower back for the spine's label (front of the lumbar spine). */
export const SPINE_ANCHOR: Vec3 = [0, -1.5, 0.05]
/** Top (upper neck) and bottom (top of the sacrum) of the drawn spine: its first and last body centres. */
export const SPINE_POINTS: { top: Vec3; bottom: Vec3 } = { top: [0, 3.38, -0.27], bottom: [0, -2.62, -0.38] }

// =============================================================================================
// Pelvis
// =============================================================================================

/** A closed tube through control points (Catmull-Rom), radius per control point. */
function tubeThrough(pts: Vec3[], radii: number[], segs: number, radial: number, closed = false): THREE.BufferGeometry {
  const ctrl = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : pts
  const rad = closed ? [radii[radii.length - 1], ...radii, radii[0], radii[1]] : radii
  const flat = new Float32Array(ctrl.length * 3)
  ctrl.forEach((p, i) => flat.set(p, i * 3))
  const n = ctrl.length
  const u0 = closed ? 1 / (n - 1) : 0, u1 = closed ? (n - 2) / (n - 1) : 1
  const P: THREE.Vector3[] = []
  const R: number[] = []
  const o = [0, 0, 0]
  for (let i = 0; i <= segs; i++) {
    const u = u0 + ((u1 - u0) * i) / segs
    catmullRom(flat, n, u, 0.5, o, 0)
    P.push(new THREE.Vector3(o[0], o[1], o[2]))
    const f = u * (n - 1)
    const k = Math.min(n - 2, Math.floor(f))
    R.push(rad[k] + (rad[k + 1] - rad[k]) * (f - k))
  }
  const curve = new THREE.CatmullRomCurve3(P, closed, 'catmullrom', 0.5)
  const g = new THREE.TubeGeometry(curve, segs, 1, radial, closed)
  // TubeGeometry has one radius: scale each ring about its centre
  const pos = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i <= segs; i++) {
    const c = curve.getPointAt(i / segs)
    const r = R[Math.min(R.length - 1, i)]
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c)
      pos.setXYZ(k, v.x, v.y, v.z)
    }
  }
  g.computeVertexNormals()
  return g
}

/**
 * A curved plate between two curves (a crest and a base), with a rounded rim: each cross-section
 * is an ellipse from crest to base, `thick` across, bowed by `bow` along `bowDir`.
 */
function plate(crest: Vec3[], base: Vec3[], thick: number[], bow: number, bowDir: Vec3, segs: number, around: number): THREE.BufferGeometry {
  const cf = new Float32Array(crest.length * 3), bf = new Float32Array(base.length * 3)
  crest.forEach((p, i) => cf.set(p, i * 3))
  base.forEach((p, i) => bf.set(p, i * 3))
  const pos: number[] = [], idx: number[] = []
  const c = [0, 0, 0], b = [0, 0, 0]
  const A = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), M = new THREE.Vector3(), prevM = new THREE.Vector3()
  const bd = new THREE.Vector3(...bowDir).normalize()
  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    catmullRom(cf, crest.length, u, 0.5, c, 0)
    catmullRom(bf, base.length, u, 0.5, b, 0)
    M.set((c[0] + b[0]) / 2, (c[1] + b[1]) / 2, (c[2] + b[2]) / 2)
    A.set(c[0] - b[0], c[1] - b[1], c[2] - b[2])
    if (i > 0) T.copy(M).sub(prevM)
    else {
      const c2 = [0, 0, 0], b2 = [0, 0, 0]
      catmullRom(cf, crest.length, 0.01, 0.5, c2, 0)
      catmullRom(bf, base.length, 0.01, 0.5, b2, 0)
      T.set((c2[0] + b2[0]) / 2 - M.x, (c2[1] + b2[1]) / 2 - M.y, (c2[2] + b2[2]) / 2 - M.z)
    }
    prevM.copy(M)
    N.crossVectors(A, T).normalize()
    if (N.dot(bd) < 0) N.negate()
    const f = u * (thick.length - 1)
    const k = Math.min(thick.length - 2, Math.floor(f))
    // taper the ends so the plate closes
    const end = Math.sin(Math.PI * Math.min(1, Math.max(0, u * 0.94 + 0.03)))
    const th = (thick[k] + (thick[k + 1] - thick[k]) * (f - k)) * Math.max(0.15, end)
    const half = 0.5 * Math.max(0.2, end)
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2
      const ca = Math.cos(a), sa = Math.sin(a)
      const bowK = bow * (1 - ca * ca)
      pos.push(
        M.x + A.x * half * ca + N.x * (th * sa + bowK),
        M.y + A.y * half * ca + N.y * (th * sa + bowK),
        M.z + A.z * half * ca + N.z * (th * sa + bowK),
      )
    }
  }
  for (let i = 0; i < segs; i++)
    for (let j = 0; j < around; j++) {
      const a = i * around + j, b2 = i * around + ((j + 1) % around)
      const c2 = a + around, d = b2 + around
      idx.push(a, c2, b2, b2, c2, d)
    }
  // close the two ends with fans
  const center = (ring: number) => {
    const v = new THREE.Vector3()
    for (let j = 0; j < around; j++) v.add(new THREE.Vector3(pos[(ring * around + j) * 3], pos[(ring * around + j) * 3 + 1], pos[(ring * around + j) * 3 + 2]))
    return v.multiplyScalar(1 / around)
  }
  for (const [ring, flip] of [[0, true], [segs, false]] as const) {
    const ci = pos.length / 3
    const c3 = center(ring)
    pos.push(c3.x, c3.y, c3.z)
    for (let j = 0; j < around; j++) {
      const a = ring * around + j, b2 = ring * around + ((j + 1) % around)
      if (flip) idx.push(ci, a, b2)
      else idx.push(ci, b2, a)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  const ng = g.toNonIndexed()
  ng.computeVertexNormals()
  return ng
}

const mirror = (pts: Vec3[]): Vec3[] => pts.map(([x, y, z]) => [-x, y, z])

/** The bony pelvis: both hip bones (wing, hip socket, pubic and sitting-bone ring) and the sacrum. */
export function pelvisGeometry(detail: number): THREE.BufferGeometry {
  const seg = Math.max(10, detail)
  const parts: THREE.BufferGeometry[] = []
  for (const side of [1, -1]) {
    const m = (p: Vec3[]) => (side > 0 ? p : mirror(p))
    // iliac wing: crest from the back (by the sacrum) round to the front point of the hip
    const crest: Vec3[] = m([
      [0.42, -2.8, -1.0],
      [0.82, -2.32, -0.86],
      [1.16, -2.18, -0.46],
      [1.27, -2.24, -0.04],
      [1.22, -2.46, 0.34],
      [1.08, -2.72, 0.54],
    ])
    const base: Vec3[] = m([
      [0.44, -3.04, -0.86],
      [0.58, -3.02, -0.66],
      [0.72, -3.08, -0.42],
      [0.8, -3.14, -0.18],
      [0.84, -3.16, 0.02],
      [0.9, -3.08, 0.22],
    ])
    parts.push(plate(crest, base, [0.07, 0.04, 0.035, 0.035, 0.04, 0.06], 0.15, [side, 0.2, -0.45], seg * 2, Math.max(10, detail)))
    // hip socket
    const socket = new THREE.SphereGeometry(0.13, Math.max(10, detail), Math.max(8, detail / 2))
    socket.scale(1, 1.05, 1.1)
    socket.translate(side * 0.84, -3.22, 0.05)
    parts.push(socket.toNonIndexed())
    // pubic and sitting-bone ring round the obturator opening
    const ring: Vec3[] = m([
      [0.72, -3.18, 0.2],
      [0.42, -3.17, 0.38],
      [0.07, -3.27, 0.43],
      [0.07, -3.47, 0.4],
      [0.27, -3.62, 0.24],
      [0.44, -3.74, 0.03],
      [0.53, -3.74, -0.2],
      [0.63, -3.5, -0.17],
      [0.76, -3.29, -0.06],
    ])
    const tube = tubeThrough(ring, [0.06, 0.05, 0.062, 0.055, 0.042, 0.05, 0.075, 0.065, 0.075], seg * 3, Math.max(8, detail / 2), true)
    parts.push(tube.toNonIndexed())
  }
  // sacrum and coccyx, curving down and back behind the rectum
  const sac: Vec3[] = [
    [0, -2.64, -0.44],
    [0, -2.9, -0.68],
    [0, -3.2, -0.96],
    [0, -3.48, -1.08],
    [0, -3.74, -1.04],
    [0, -3.9, -0.94],
  ]
  const halfW = [0.48, 0.42, 0.3, 0.17, 0.08, 0.04]
  const crestS = sac.map(([x, y, z], i) => [x + halfW[i], y, z] as Vec3)
  const baseS = sac.map(([x, y, z], i) => [x - halfW[i], y, z] as Vec3)
  parts.push(plate(crestS, baseS, [0.15, 0.13, 0.1, 0.07, 0.05, 0.04], 0.08, [0, 0.3, -1], seg * 2, Math.max(10, detail)))
  for (const p of parts) {
    for (const k of Object.keys(p.attributes)) if (k !== 'position' && k !== 'normal') p.deleteAttribute(k)
  }
  const merged = mergeGeometries(parts)!
  merged.computeVertexNormals()
  return merged
}

/** A point on the pelvis for its label: the front of the left iliac crest. */
export const PELVIS_ANCHOR: Vec3 = [1.15, -2.55, 0.42]
