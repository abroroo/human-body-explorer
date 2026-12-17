import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { tubeGeometry } from '../core/geometry'
import { Path3 } from '../core/paths'
import type { FlowSeg } from '../particles/ParticleFlow'

/**
 * Geometry of one placental villus, cut open at the front like the gut villus (micro/Villus.tsx)
 * so the two read as relatives: a finger of the baby's tissue standing in the mother's blood.
 * Outside: the intervillous space, where the mother's blood streams past. The surface: one thin,
 * continuous cell layer (the syncytium, here "the cell layer") with a fringe of microvilli and
 * scattered nuclei. Inside: a soft core with the baby's capillaries, in from the artery on the
 * left, through loops across the back, out through the vein on the right, to the baby.
 *
 * Pure three.js (no React, no WebGL), deterministic, in LOCAL coordinates: the origin is the centre
 * of the villus (C frames it like the gut villus, BUILD_PLAN 5.6), +Y along the villus, the cut
 * faces +Z (the camera side). Sizes are not to scale.
 */
export const VILLUS = {
  /** tip height above the stem's reference level */
  H: 1.6,
  /** nominal radius of the finger */
  R: 0.33,
  /** thickness of the cell layer */
  T: 0.055,
  /** half-angle of the front cutaway (radians around +Y, from +Z): nearly a half section */
  CUT: 1.36,
  /** reference height of the centre; local y = h - CENTER */
  CENTER: 0.8,
  /** the stem continues below the view */
  BOTTOM: -0.75,
} as const

const { H, R, T, CUT, CENTER, BOTTOM } = VILLUS
const HD = H - 0.34 // where the dome starts
/** the cut along the body (the maternal streams keep clear of it) */
const BODY0 = CUT
const BODY1 = Math.PI * 2 - CUT

export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Small deterministic generator, so the villus is the same on every visit. */
export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/**
 * Half-angle of the cutaway at height h: CUT along the body, opening to a half section (pi/2) over
 * the dome, so the two cut faces meet flat at the tip instead of in a crease.
 */
export const cutAt = (h: number) => CUT + (Math.PI / 2 - CUT) * smoothstep(HD - 0.14, H - 0.02, h)
const phi0 = (h: number) => cutAt(h)
const phi1 = (h: number) => Math.PI * 2 - cutAt(h)

const bodyR = (h: number) => R * (1 + 0.045 * Math.sin(3.7 * h + 0.4) + 0.025 * Math.sin(8.3 * h + 2)) * (1 - 0.17 * smoothstep(0.15, -0.65, h))
const RD = bodyR(HD)

/** A point of the profile: height, radius and the 2D outward normal (radial, up). */
export interface ProfilePoint {
  h: number
  r: number
  nr: number
  ny: number
}

/** The villus outline from the stem up to the tip (the tip has r = 0). */
export function villusProfile(stepH = 0.04, domeSteps = 10): ProfilePoint[] {
  const out: ProfilePoint[] = []
  for (let h = BOTTOM; h < HD - 1e-6; h += stepH) {
    const dr = (bodyR(h + 0.001) - bodyR(h - 0.001)) / 0.002
    const l = Math.hypot(1, dr)
    out.push({ h, r: bodyR(h), nr: 1 / l, ny: -dr / l })
  }
  const b = H - HD
  for (let k = 0; k <= domeSteps; k++) {
    const a = (k / domeSteps) * (Math.PI / 2)
    const nr = b * Math.cos(a), ny = RD * Math.sin(a)
    const l = Math.hypot(nr, ny)
    out.push({ h: HD + b * Math.sin(a), r: Math.max(0.0005, RD * Math.cos(a)), nr: nr / l, ny: ny / l })
  }
  return out
}

/** Gentle unevenness of living tissue, along the surface normal (scene units). */
export function surfaceDisp(phi: number, h: number, r: number) {
  const w = 0.6 * Math.sin(3 * phi + 7.3 * h) * Math.sin(5.1 * h + 1.7 * phi) + 0.4 * Math.sin(7 * phi - 11 * h + 1)
  return 0.011 * w * Math.min(1, r / R)
}

/** Local point on the surface: `depth` 0 = outer surface, T = inner surface, along the normal. */
export function surfacePoint(p: ProfilePoint, phi: number, depth: number, out: THREE.Vector3) {
  const off = surfaceDisp(phi, p.h, p.r) - depth
  const r = Math.max(0, p.r + off * p.nr)
  return out.set(r * Math.sin(phi), p.h + off * p.ny - CENTER, r * Math.cos(phi))
}

/** Outward surface normal (local) at a profile point and angle. */
export const outwardNormal = (p: ProfilePoint, phi: number, out: THREE.Vector3) =>
  out.set(p.nr * Math.sin(phi), p.ny, p.nr * Math.cos(phi)).normalize()

/** Normal of a cut face, pointing into the opening (toward the camera side). */
export const faceNormal = (phi: number, out: THREE.Vector3) =>
  phi < Math.PI ? out.set(-Math.cos(phi), 0, Math.sin(phi)) : out.set(Math.cos(phi), 0, -Math.sin(phi))

/** Fades the stem into the dark below the view (vertex colour multiplier). */
const stemFade = (h: number) => 0.18 + 0.82 * smoothstep(BOTTOM + 0.05, 0.1, h)

function shell(profile: ProfilePoint[], segs: number, depth: number, inward: boolean) {
  const pos: number[] = [], col: number[] = [], idx: number[] = []
  const v = new THREE.Vector3()
  const cols = segs + 1
  for (const p of profile) {
    const f = stemFade(p.h)
    const a = phi0(p.h), b = phi1(p.h)
    for (let j = 0; j <= segs; j++) {
      const phi = a + ((b - a) * j) / segs
      surfacePoint(p, phi, depth, v)
      pos.push(v.x, v.y, v.z)
      col.push(f, f, f)
    }
  }
  for (let i = 0; i < profile.length - 1; i++)
    for (let j = 0; j < segs; j++) {
      const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1
      if (inward) idx.push(a, c, b, b, c, d)
      else idx.push(a, b, c, b, d, c)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** The two cut faces: the cell layer seen in section, the "gate" itself. */
function cutFaces(profile: ProfilePoint[], outerCol: THREE.Color, innerCol: THREE.Color) {
  const pos: number[] = [], col: number[] = [], nor: number[] = [], idx: number[] = []
  const v = new THREE.Vector3(), n = new THREE.Vector3()
  for (const right of [true, false]) {
    const base = pos.length / 3
    for (const p of profile) {
      const f = stemFade(p.h)
      const phi = right ? phi0(p.h) : phi1(p.h)
      faceNormal(phi, n)
      for (const k of [0, 1]) {
        // k 0 = inner edge (the baby's side), 1 = outer edge (the mother's side)
        surfacePoint(p, phi, k ? 0 : T, v)
        pos.push(v.x, v.y, v.z)
        nor.push(n.x, n.y, n.z)
        // graded across the layer: cool and luminous on the mother's side, warmer on the baby's
        const c = k ? outerCol : innerCol
        col.push(c.r * f, c.g * f, c.b * f)
      }
    }
    for (let i = 0; i < profile.length - 1; i++) {
      const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3
      if (right) idx.push(a, b, c, b, d, c)
      else idx.push(a, c, b, b, c, d)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  return g
}

/** profile point at height h (interpolated), for placing things on the surface */
export function profileAt(profile: ProfilePoint[], h: number): ProfilePoint {
  if (h <= profile[0].h) return profile[0]
  for (let i = 1; i < profile.length; i++) {
    const p1 = profile[i]
    if (p1.h >= h) {
      const p0 = profile[i - 1]
      const f = (h - p0.h) / Math.max(1e-6, p1.h - p0.h)
      const nr = p0.nr + (p1.nr - p0.nr) * f, ny = p0.ny + (p1.ny - p0.ny) * f
      const l = Math.hypot(nr, ny)
      return { h, r: p0.r + (p1.r - p0.r) * f, nr: nr / l, ny: ny / l }
    }
  }
  return profile[profile.length - 1]
}

/** Point inside the villus at angle phi, height h, `inset` inside the cell layer. */
function innerPoint(profile: ProfilePoint[], phi: number, h: number, inset: number) {
  const p = profileAt(profile, h)
  const r = Math.max(0.02, p.r - T - inset)
  return new THREE.Vector3(r * Math.sin(phi), h - CENTER, r * Math.cos(phi))
}

/** Where a substance can cross: one point of the visible cell layer, with its way to the baby. */
export interface CrossingSite {
  /** -1 left cut face, +1 right */
  side: -1 | 1
  /** height along the villus (profile h) */
  h: number
  /** just outside the layer (mother's side), slightly toward the camera */
  out: THREE.Vector3
  /** just inside the layer (baby's side) */
  inn: THREE.Vector3
  /** middle of the layer, where a transporter ring sits */
  mid: THREE.Vector3
  /** outward surface normal (toward the mother's blood) */
  normal: THREE.Vector3
  /** normal of the cut face (toward the camera side) */
  face: THREE.Vector3
  /** from `inn` through the baby's capillaries to where the blood leaves for the baby */
  inside: Path3
}

export interface VillusBuild {
  profile: ProfilePoint[]
  outer: THREE.BufferGeometry
  inner: THREE.BufferGeometry
  band: THREE.BufferGeometry
  vessels: THREE.BufferGeometry
  /** instance matrices: nuclei of the cell layer, microvilli fringe, background villi */
  nuclei: THREE.Matrix4[]
  fringe: THREE.Matrix4[]
  neighbours: { m: THREE.Matrix4; shade: number }[]
  neighbourGeo: THREE.BufferGeometry
  /** the baby's blood (artery -> loops -> vein) and the mother's blood streaming around */
  fetalFlow: FlowSeg[]
  maternalFlow: FlowSeg[]
  /** the maternal streams themselves (substances arriving with the mother's blood start on them) */
  streams: Path3[]
  sites: CrossingSite[]
  anchors: Record<'gateMaternal' | 'gateLayer' | 'gateFetal', THREE.Vector3>
  dispose: () => void
}

export interface VillusColors {
  fetalIn: string
  fetalOut: string
  maternalRich: string
  maternalPoor: string
  /** the cell layer in section: its mother's side and its baby's side */
  bandOuter: THREE.ColorRepresentation
  bandInner: THREE.ColorRepresentation
}

/** Builds everything once per quality tier. */
export function buildVillus(opts: { low: boolean; colors: VillusColors }): VillusBuild {
  const { low, colors } = opts
  const rand = seeded(29)
  const profile = villusProfile(low ? 0.06 : 0.035, low ? 7 : 11)
  const segs = low ? 30 : 56
  const outer = shell(profile, segs, 0, false)
  const inner = shell(profile, segs, T, true)
  const band = cutFaces(profile, new THREE.Color(colors.bandOuter), new THREE.Color(colors.bandInner))
  const v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)

  // --- nuclei of the syncytium: on the outer surface and in the two cut faces ------------------
  const nuclei: THREE.Matrix4[] = []
  const nOuter = low ? 40 : 80
  for (let i = 0; i < nOuter; i++) {
    const p = profileAt(profile, -0.1 + rand() * (H - 0.18))
    const phi = phi0(p.h) + 0.12 + rand() * (phi1(p.h) - phi0(p.h) - 0.24)
    surfacePoint(p, phi, 0.012, v)
    outwardNormal(p, phi, n)
    q.setFromUnitVectors(up, n)
    const k = 0.011 + rand() * 0.006
    nuclei.push(new THREE.Matrix4().compose(v.clone(), q.clone(), s.set(k, 0.005, k * (0.7 + rand() * 0.5)).clone()))
  }
  // in the section: scattered through the layer's thickness and in small clusters, as nuclei lie
  // in a syncytium, never as a row of dots
  for (const right of [true, false]) {
    const count = low ? 7 : 12
    for (let i = 0; i < count; i++) {
      const cluster = 1 + Math.floor(rand() * 2.4)
      const h0 = 0.05 + rand() * (H - 0.2)
      for (let j = 0; j < cluster; j++) {
        const p = profileAt(profile, h0 + (rand() - 0.5) * 0.06)
        const phi = right ? phi0(p.h) : phi1(p.h)
        faceNormal(phi, n)
        q.setFromUnitVectors(up, n)
        surfacePoint(p, phi, T * (0.2 + rand() * 0.6), v)
        v.addScaledVector(n, 0.0015)
        const a = 0.006 + rand() * 0.004
        nuclei.push(new THREE.Matrix4().compose(v.clone(), q.clone(), s.set(a, 0.0025, a * (0.55 + rand() * 0.5)).clone()))
      }
    }
  }

  // --- microvilli fringe along the outer edge of each cut face (the mother's side) -------------
  const fringe: THREE.Matrix4[] = []
  // a soft brush, not a comb: fine, dense, uneven, leaning a little each its own way
  const nFringe = low ? 110 : 260
  const lean = new THREE.Quaternion(), axis = new THREE.Vector3()
  for (const right of [true, false]) {
    for (let i = 0; i < nFringe; i++) {
      const p = profileAt(profile, -0.05 + ((i + rand()) / nFringe) * (H + 0.04))
      if (p.r < 0.01) continue
      const phi = right ? phi0(p.h) + 0.02 + rand() * 0.05 : phi1(p.h) - 0.02 - rand() * 0.05
      outwardNormal(p, phi, n)
      surfacePoint(p, phi, 0.001, v)
      q.setFromUnitVectors(up, n)
      lean.setFromAxisAngle(axis.set(rand() - 0.5, 0, rand() - 0.5).normalize(), (rand() - 0.5) * 0.7)
      q.premultiply(lean)
      const len = 0.004 + rand() * rand() * 0.008
      fringe.push(new THREE.Matrix4().compose(v.clone(), q.clone(), s.set(0.0022, len, 0.0022).clone()))
    }
  }

  // --- the baby's capillaries ------------------------------------------------------------------
  // Two thin stem vessels deep in the core, and hairpin capillary loops that reach out to the cell
  // layer on both sides and swell against it (where the layer between the two bloods is thinnest).
  const PHI_A = Math.PI + 0.3 // artery: just left of the back's middle, as seen from the camera
  const PHI_V = Math.PI - 0.3 // vein: just right of it
  const DEEP = 0.1
  const TOP = HD - 0.02
  const step = low ? 0.04 : 0.022
  // the stems wander a little, as vessels do
  const stem = (phi: number, hs: number[]) => hs.map((h, k) => innerPoint(profile, phi + 0.09 * Math.sin(k * 2.1 + phi * 3), h, DEEP + 0.02 * Math.cos(k * 1.7)))
  const artery = Path3.spline(stem(PHI_A, [BOTTOM + 0.05, -0.2, 0.15, 0.45, 0.75, 1.0, TOP]), [0.017, 0.012], step)
  const vein = Path3.spline(stem(PHI_V, [TOP, 1.0, 0.75, 0.45, 0.15, -0.2, BOTTOM + 0.05]), [0.013, 0.019], step)
  const tipLoop = Path3.spline(
    [artery.end, innerPoint(profile, PHI_A + 0.55, HD + 0.12, 0.035), innerPoint(profile, Math.PI, HD + 0.24, 0.03), innerPoint(profile, PHI_V - 0.55, HD + 0.12, 0.035), vein.start],
    0.013,
    step,
  )
  const wallL = BODY1 - 0.42 // just behind the left cut face
  const wallR = BODY0 + 0.42
  // uneven heights and lengths, so the loops read as living capillaries, not a ladder
  const loopH = low ? [0.22, 0.5, 0.74, 1.02] : [0.14, 0.27, 0.43, 0.55, 0.71, 0.84, 0.98, 1.1]
  const loopLeft = loopH.map((_, i) => (i % 2 === 0) !== (i % 4 === 3))
  const loops = loopH.map((h, i) => {
    const left = loopLeft[i]
    const w = left ? wallL : wallR
    const sgn = left ? 1 : -1
    const reach = 0.1 + rand() * 0.09 // how far it runs up along the layer
    const sway = (rand() - 0.5) * 0.18
    const a0 = artery.nearestU(innerPoint(profile, PHI_A, h, DEEP))
    const pts = [
      artery.at(a0, new THREE.Vector3()),
      innerPoint(profile, (w + (left ? PHI_A : PHI_V)) / 2 + sway, h - 0.02, 0.07),
      innerPoint(profile, w - sgn * 0.1, h + 0.005, 0.03),
      innerPoint(profile, w + sgn * 0.04, h + reach * 0.45, 0.018),
      innerPoint(profile, w - sgn * 0.02, h + reach, 0.024),
      innerPoint(profile, (w + (left ? PHI_A : PHI_V)) / 2 - sway, h + reach + 0.02, 0.075),
      vein.at(vein.nearestU(innerPoint(profile, PHI_V, h + reach * 0.8, DEEP)), new THREE.Vector3()),
    ]
    const p = Path3.spline(pts, 0.01, step)
    // swollen where it lies against the layer (terminal villi have wide, sinus-like capillaries)
    const radii = Array.from({ length: p.n }, (_, j) => {
      const u = j / Math.max(1, p.n - 1)
      return 0.0085 + 0.0075 * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.2) / 0.6))) ** 2
    })
    return new Path3(p.pts, radii)
  })

  const tubeWith = (path: Path3, radial: number, c0: THREE.Color, c1: THREE.Color) => {
    const g = tubeGeometry(path, radial)
    const au = g.attributes.aU
    const col = new Float32Array(au.count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < au.count; i++) {
      c.copy(c0).lerp(c1, au.getX(i))
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }
  const cIn = new THREE.Color(colors.fetalIn), cOut = new THREE.Color(colors.fetalOut)
  const tubes = [
    tubeWith(artery, low ? 8 : 10, cIn, cIn),
    tubeWith(vein, low ? 8 : 10, cOut, cOut),
    tubeWith(tipLoop, low ? 6 : 8, cIn, cOut),
    ...loops.map((a) => tubeWith(a, low ? 6 : 8, cIn, cOut)),
  ]
  const vessels = mergeGeometries(tubes)!
  tubes.forEach((t) => t.dispose())

  // --- the baby's blood: artery -> loops -> vein --------------------------------------------
  const fetalFlow: FlowSeg[] = []
  const IN = colors.fetalIn, OUT = colors.fetalOut
  const loopVenU = loops.map((a) => vein.nearestU(a.end))
  const venIdx = loopVenU.map((u) => {
    fetalFlow.push({ path: vein.slice(u, 1), color: OUT, spread: 0.45 })
    return fetalFlow.length - 1
  })
  const venFull = fetalFlow.length
  fetalFlow.push({ path: vein, color: OUT, spread: 0.45 })
  const tipIdx = fetalFlow.length
  fetalFlow.push({ path: tipLoop, color: [IN, OUT], next: [venFull], spread: 0.35, speed: 0.7 })
  const loopIdx = loops.map((a, i) => {
    fetalFlow.push({ path: a, color: [IN, OUT], next: [venIdx[i]], spread: 0.4, speed: 0.7 })
    return fetalFlow.length - 1
  })
  const artCuts = [0, ...loops.map((a) => artery.nearestU(a.start)), 1]
  const artIdx: number[] = []
  for (let i = 0; i < artCuts.length - 1; i++) {
    artIdx.push(fetalFlow.length)
    fetalFlow.push({ path: artery.slice(artCuts[i], Math.max(artCuts[i] + 0.01, artCuts[i + 1])), color: IN, spread: 0.45 })
  }
  artIdx.forEach((idx, i) => {
    if (i < loopIdx.length) {
      fetalFlow[idx].next = [loopIdx[i], artIdx[i + 1]]
      fetalFlow[idx].weights = [0.4, 0.6]
    } else fetalFlow[idx].next = [tipIdx]
  })

  // --- the mother's blood, streaming up and around the villus --------------------------------
  const streams: Path3[] = []
  const nStreams = low ? 10 : 16
  for (let i = 0; i < nStreams; i++) {
    const side = i % 2 ? 1 : -1
    // angles outside the cut, from the side of the opening round to the back
    const phi = side > 0 ? BODY0 + 0.12 + rand() * (Math.PI - BODY0 - 0.2) : BODY1 - 0.12 - rand() * (BODY1 - Math.PI - 0.2)
    const gap = 0.07 + rand() * 0.42
    const twist = (rand() - 0.5) * 0.5
    const at = (h: number, ph: number, g: number) => {
      const p = profileAt(profile, Math.min(h, HD))
      const r = (h > HD ? Math.max(0.1, RD * Math.cos(Math.asin(Math.min(1, (h - HD) / (H - HD))))) : p.r) + g
      return new THREE.Vector3(r * Math.sin(ph), h - CENTER, r * Math.cos(ph))
    }
    const pts = [
      at(BOTTOM - 0.15, phi - twist * 0.6, gap + 0.25),
      at(-0.15, phi - twist * 0.3, gap + 0.05),
      at(0.45, phi, gap),
      at(0.95, phi + twist * 0.3, gap),
      at(HD, phi + twist * 0.6, gap + 0.02),
    ]
    // over the top and away toward the back
    const topR = 0.12 + gap * 0.9
    const exitPhi = Math.PI + side * (0.4 + rand() * 0.6)
    pts.push(new THREE.Vector3(topR * Math.sin(phi), H + gap * 0.75 - CENTER, topR * Math.cos(phi)))
    pts.push(new THREE.Vector3(0.45 * Math.sin(exitPhi), H + 0.55 + rand() * 0.3 - CENTER, 0.6 * Math.cos(exitPhi)))
    const path = Path3.spline(pts, 0.035 + gap * 0.1, 0.03)
    streams.push(path)
  }
  const maternalFlow: FlowSeg[] = streams.map((p) => ({ path: p, color: [colors.maternalRich, colors.maternalPoor], spread: 0.6 }))

  // --- crossing sites along both cut faces ----------------------------------------------------
  const sites: CrossingSite[] = []
  const perSide = low ? 10 : 14
  const heights = heightsByArcLength(profile, 0.22, H - 0.1, perSide)
  for (const side of [-1, 1] as const) {
    for (const h of heights) {
      const phi = side < 0 ? phi1(h) : phi0(h)
      const face = faceNormal(phi, new THREE.Vector3())
      const p = profileAt(profile, h)
      const normal = outwardNormal(p, phi, new THREE.Vector3())
      const lift = face.clone().multiplyScalar(0.016)
      const out = surfacePoint(p, phi, -0.022, new THREE.Vector3()).add(lift)
      const inn = surfacePoint(p, phi, T + 0.024, new THREE.Vector3()).add(lift)
      const mid = surfacePoint(p, phi, T / 2, new THREE.Vector3()).addScaledVector(face, 0.006)
      // inside: into the nearest capillary loop on its side, then with the baby's blood away
      let inside: Path3
      const near = new THREE.Vector3()
      if (h > HD + 0.04) {
        const u0 = tipLoop.nearestU(inn)
        inside = Path3.concat([Path3.fromPoints([inn, tipLoop.at(u0, near)], 0.01), tipLoop.slice(u0, 1), vein])
      } else {
        let best = -1, bestD = Infinity, bestU = 0
        loops.forEach((loop, k) => {
          if (loopLeft[k] !== side < 0) return
          const u = loop.nearestU(inn)
          const d = loop.at(u, near).distanceTo(inn)
          if (d < bestD) (best = k), (bestD = d), (bestU = u)
        })
        const loop = loops[best]
        inside = Path3.concat([Path3.fromPoints([inn, loop.at(bestU, near)], 0.01), loop.slice(bestU, 1), vein.slice(loopVenU[best], 1)])
      }
      sites.push({ side, h, out, inn, mid, normal, face, inside })
    }
  }

  // --- background villi (the rest of the villous tree), soft and out of the way ---------------
  const neighbourProfile = villusProfile(0.12, 5).filter((_, i, a) => i % 2 === 0 || i === a.length - 1)
  const neighbourGeo = new THREE.LatheGeometry(
    neighbourProfile.map((p) => new THREE.Vector2(p.r, p.h)),
    low ? 12 : 18,
  )
  const neighbours: { m: THREE.Matrix4; shade: number }[] = []
  const nb = low ? 5 : 8
  for (let i = 0; i < nb; i++) {
    const side = i % 2 ? 1 : -1
    const x = side * (0.75 + rand() * 0.9)
    const z = -0.7 - rand() * 1.8
    const y = -1.4 + rand() * 1.1
    const tilt = new THREE.Euler((rand() - 0.5) * 0.5, rand() * Math.PI, side * (0.15 + rand() * 0.45))
    const sc = 0.55 + rand() * 0.45
    neighbours.push({
      m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(tilt), new THREE.Vector3(sc, sc * (0.8 + rand() * 0.4), sc)),
      shade: 0.35 + 0.65 * (1 - (-z - 0.7) / 1.8),
    })
  }

  const labelSite = sites.find((st) => st.side > 0 && st.h > 0.95) ?? sites[sites.length - 1]
  const anchors = {
    gateMaternal: new THREE.Vector3(-(bodyR(0.95) + 0.2), 0.95 - CENTER, 0.12),
    gateLayer: labelSite.mid.clone(),
    gateFetal: loops[Math.min(loops.length - 1, Math.floor(loops.length / 2))].at(0.5, new THREE.Vector3()),
  }

  const disposables = [outer, inner, band, vessels, neighbourGeo]
  return {
    profile, outer, inner, band, vessels, nuclei, fringe, neighbours, neighbourGeo,
    fetalFlow, maternalFlow, streams, sites, anchors,
    dispose: () => disposables.forEach((d) => d.dispose()),
  }
}

/** `count` heights spread evenly along the outline (arc length) between h0 and h1. */
export function heightsByArcLength(profile: ProfilePoint[], h0: number, h1: number, count: number): number[] {
  const pts = profile.filter((p) => p.h >= h0 && p.h <= h1)
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].h - pts[i - 1].h, pts[i].r - pts[i - 1].r))
  const total = cum[cum.length - 1]
  const out: number[] = []
  for (let k = 0; k < count; k++) {
    const target = ((k + 0.5) / count) * total
    let i = 1
    while (i < cum.length - 1 && cum[i] < target) i++
    const f = (target - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1])
    out.push(pts[i - 1].h + (pts[i].h - pts[i - 1].h) * f)
  }
  return out
}

/** Pushes a local point out of the villus into the mother's blood around it (mutates p). */
export function clampToMaternal(profile: ProfilePoint[], p: THREE.Vector3) {
  const h = Math.min(H + 0.5, Math.max(0.15, p.y + CENTER))
  p.y = h - CENTER
  const minR = (h >= H ? 0.05 : profileAt(profile, h).r) + 0.16
  const rr = Math.hypot(p.x, p.z)
  if (rr < 1e-4) p.set(0, p.y, minR)
  else if (rr < minR) {
    p.x *= minR / rr
    p.z *= minR / rr
  }
  return p
}
