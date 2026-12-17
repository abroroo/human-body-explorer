/**
 * The organ displacement field (BUILD_PLAN 5.4): one smooth map from the non-pregnant body to the
 * body at a given week, evaluated identically in JS (particles, bolus, camera targets, bounds) and
 * in GLSL (organ meshes, diaphragm). Keep the two twins in step: shared constants live here.
 *
 *   p' = p + A(p)                          anchors: per-organ offsets, Gaussian-blended
 *   p'' = clear(p')                        pushed out of the uterus, up and sideways, never forward
 *   D(p) = p + m(p) * (p'' - p)            m = 0 on the great vessels, 1 a little away from them
 */
import * as THREE from 'three'
import { line } from '../core/centerlines'
import type { Vec3 } from '../core/types'
import { ANCHOR_IDS, ANCHORS, CLEARANCE, CURVES, STILL_VESSELS, VESSEL_MARGIN, type Curve } from './data/organs'
import { smoothstep, weekTable } from './math'
import { eggCoords, eggPoint, GLSL_EGG, newUterusShape, uterusShape, type UterusShape } from './uterus'

export const N_ANCHORS = ANCHOR_IDS.length

/** Anchor rest positions and 1/sigma^2, fixed. */
const ANCHOR_POS = new Float32Array(N_ANCHORS * 4)
ANCHOR_IDS.forEach((id, i) => {
  const a = ANCHORS[id]
  ANCHOR_POS.set([a.at[0], a.at[1], a.at[2], 1 / (a.sigma * a.sigma)], i * 4)
})

/** Capsules along the still vessels: a (xyz, radius) and b (xyz, radius) per segment. */
function buildVessels(): Float32Array {
  const segs: number[] = []
  const tmp = new THREE.Vector3()
  for (const v of STILL_VESSELS) {
    const path = line(v.line)
    const len = path.length * (v.to - v.from)
    const n = Math.max(1, Math.round(len / VESSEL_MARGIN.step))
    let prev: number[] | null = null
    for (let i = 0; i <= n; i++) {
      const u = v.from + ((v.to - v.from) * i) / n
      path.at(u, tmp)
      const cur = [tmp.x, tmp.y, tmp.z, path.radiusAt(u)]
      if (prev) segs.push(...prev, ...cur)
      prev = cur
    }
  }
  return Float32Array.from(segs)
}
const VESSELS = buildVessels()
export const N_VESSELS = VESSELS.length / 8

const curveAt = weekTable(CURVES)

/** Everything the field needs at one week. Mutable so the renderer can update it in place. */
export interface FieldState {
  week: number
  offsets: Float32Array
  uterus: UterusShape
}

export function newFieldState(): FieldState {
  return { week: NaN, offsets: new Float32Array(N_ANCHORS * 3), uterus: newUterusShape() }
}

const curveScratch = {} as Record<Curve, number>

/** Writes the field at `week` into `st` (allocation-free). */
export function updateFieldState(st: FieldState, week: number): FieldState {
  if (st.week === week) return st
  st.week = week
  const c = curveAt(week, curveScratch)
  for (let i = 0; i < N_ANCHORS; i++) {
    const a = ANCHORS[ANCHOR_IDS[i]]
    const k = c[a.curve as Curve]
    st.offsets[i * 3] = a.term[0] * k
    st.offsets[i * 3 + 1] = a.term[1] * k
    st.offsets[i * 3 + 2] = a.term[2] * k
  }
  uterusShape(week, st.uterus)
  return st
}

/** Distance from p to the surface of the nearest still vessel (negative inside). */
function vesselDistance(x: number, y: number, z: number) {
  let best = Infinity
  const V = VESSELS
  for (let i = 0; i < V.length; i += 8) {
    const ax = V[i], ay = V[i + 1], az = V[i + 2], ar = V[i + 3]
    const bx = V[i + 4] - ax, by = V[i + 5] - ay, bz = V[i + 6] - az, br = V[i + 7]
    const px = x - ax, py = y - ay, pz = z - az
    const bb = bx * bx + by * by + bz * bz
    const h = bb > 0 ? Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / bb)) : 0
    const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - (ar + (br - ar) * h)
    if (d < best) best = d
  }
  return best
}

const q = new Float32Array(3)
const tmpOut = new Float32Array(3)

/**
 * Moves the point (x, y, z) of the non-pregnant body to where it sits at the state's week, written
 * into out (may alias nothing; allocation-free).
 */
export function displace(st: FieldState, x: number, y: number, z: number, out: Vec3 | Float32Array | { x: number; y: number; z: number }, clear = true) {
  // anchors
  let ax = 0, ay = 0, az = 0, wsum = 0
  for (let i = 0; i < N_ANCHORS; i++) {
    const dx = x - ANCHOR_POS[i * 4], dy = y - ANCHOR_POS[i * 4 + 1], dz = z - ANCHOR_POS[i * 4 + 2]
    const e = (dx * dx + dy * dy + dz * dz) * ANCHOR_POS[i * 4 + 3]
    if (e > 9) continue
    const w = Math.exp(-e)
    wsum += w
    ax += w * st.offsets[i * 3]
    ay += w * st.offsets[i * 3 + 1]
    az += w * st.offsets[i * 3 + 2]
  }
  const norm = 1 / (wsum + ANCHOR_REST)
  let px = x + ax * norm, py = y + ay * norm, pz = z + az * norm
  // uterus clearance
  const u = st.uterus
  const s = clear ? eggCoords(u, px, py, pz, q) : Infinity
  if (s < CLEARANCE.outer) {
    const target = s + CLEARANCE.inner * (1 - smoothstep(0, CLEARANCE.outer, s))
    // above the equator: up, sideways and back, never forward; below it: straight out (down, aside)
    const m = smoothstep(CLEARANCE.lowFrom, CLEARANCE.lowTo, q[1])
    let dx = q[0]
    let dy = q[1] + (Math.max(q[1], 0) + CLEARANCE.up - q[1]) * m
    let dz = q[2] + ((q[2] < 0 ? q[2] * CLEARANCE.back : 0) - q[2]) * m
    let dl = Math.hypot(dx, dy, dz)
    if (dl < 1e-4) {
      dx = 0
      dy = 1
      dz = 0
      dl = 1
    }
    dx /= dl
    dy /= dl
    dz /= dl
    const b = q[0] * dx + q[1] * dy + q[2] * dz
    const lam = -b + Math.sqrt(Math.max(0, b * b - s * s + target * target))
    eggPoint(u, q[0] + lam * dx, q[1] + lam * dy, q[2] + lam * dz, tmpOut)
    px = tmpOut[0]
    py = tmpOut[1]
    pz = tmpOut[2]
  }
  // great vessels stay put
  const m = smoothstep(VESSEL_MARGIN.from, VESSEL_MARGIN.to, vesselDistance(x, y, z))
  const rx = x + (px - x) * m, ry = y + (py - y) * m, rz = z + (pz - z) * m
  if (out instanceof Float32Array || Array.isArray(out)) {
    out[0] = rx
    out[1] = ry
    out[2] = rz
  } else {
    out.x = rx
    out.y = ry
    out.z = rz
  }
  return out
}

/** Weight of "stay where you are" in the anchor blend: far from every anchor, nothing moves. */
export const ANCHOR_REST = 0.08

// --------------------------------------------------------------------------------------------
// GLSL twin
// --------------------------------------------------------------------------------------------

const f = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${n}`)

/** Declarations for a vertex shader: uniforms, `vec3 pregDisplace(vec3 p)` and `pregDisplaceAnchors`. */
export const GLSL_FIELD = /* glsl */ `
#define PREG_ANCHORS ${N_ANCHORS}
#define PREG_VESSELS ${N_VESSELS}
uniform vec4 uPregAnchor[PREG_ANCHORS];
uniform vec3 uPregOffset[PREG_ANCHORS];
uniform vec4 uPregVesselA[PREG_VESSELS];
uniform vec4 uPregVesselB[PREG_VESSELS];
${GLSL_EGG}
float pregVesselDistance(vec3 p) {
  float best = 1e5;
  for (int i = 0; i < PREG_VESSELS; i++) {
    vec4 a = uPregVesselA[i];
    vec4 b = uPregVesselB[i];
    vec3 pa = p - a.xyz;
    vec3 ba = b.xyz - a.xyz;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0.0, 1.0);
    best = min(best, length(pa - ba * h) - mix(a.w, b.w, h));
  }
  return best;
}
vec3 pregDisplaceFull(vec3 p, bool clear) {
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  for (int i = 0; i < PREG_ANCHORS; i++) {
    vec3 d = p - uPregAnchor[i].xyz;
    float e = dot(d, d) * uPregAnchor[i].w;
    if (e > 9.0) continue;
    float w = exp(-e);
    wsum += w;
    acc += w * uPregOffset[i];
  }
  vec3 pp = p + acc / (wsum + ${f(ANCHOR_REST)});
  vec3 q;
  float s = clear ? eggCoords(pp, q) : 1e5;
  if (s < ${f(CLEARANCE.outer)}) {
    float target = s + ${f(CLEARANCE.inner)} * (1.0 - smoothstep(0.0, ${f(CLEARANCE.outer)}, s));
    float m = smoothstep(${f(CLEARANCE.lowFrom)}, ${f(CLEARANCE.lowTo)}, q.y);
    vec3 up = vec3(q.x, max(q.y, 0.0) + ${f(CLEARANCE.up)}, q.z < 0.0 ? q.z * ${f(CLEARANCE.back)} : 0.0);
    vec3 dir = mix(q, up, m);
    dir = length(dir) < 1e-4 ? vec3(0.0, 1.0, 0.0) : normalize(dir);
    float b = dot(q, dir);
    float lam = -b + sqrt(max(0.0, b * b - s * s + target * target));
    pp = eggPoint(q + lam * dir, 0.0);
  }
  float m = smoothstep(${f(VESSEL_MARGIN.from)}, ${f(VESSEL_MARGIN.to)}, pregVesselDistance(p));
  return p + (pp - p) * m;
}
/** organs: anchors, then out of the uterus */
vec3 pregDisplace(vec3 p) { return pregDisplaceFull(p, true); }
/** sheets that rise with the organs but must not be blown open by the uterus (the diaphragm) */
vec3 pregDisplaceAnchors(vec3 p) { return pregDisplaceFull(p, false); }`

export interface FieldUniforms {
  uPregAnchor: { value: THREE.Vector4[] }
  uPregOffset: { value: THREE.Vector3[] }
  uPregVesselA: { value: THREE.Vector4[] }
  uPregVesselB: { value: THREE.Vector4[] }
  uUtC: { value: THREE.Vector3 }
  uUtAxis: { value: THREE.Vector2 }
  uUtR: { value: THREE.Vector4 }
  uUtBend: { value: number }
}

/** One shared set of field uniforms; every patched material references the same objects. */
export function createFieldUniforms(): FieldUniforms {
  const anchors = Array.from({ length: N_ANCHORS }, (_, i) => new THREE.Vector4().fromArray(ANCHOR_POS, i * 4))
  const vA = Array.from({ length: N_VESSELS }, (_, i) => new THREE.Vector4().fromArray(VESSELS, i * 8))
  const vB = Array.from({ length: N_VESSELS }, (_, i) => new THREE.Vector4().fromArray(VESSELS, i * 8 + 4))
  return {
    uPregAnchor: { value: anchors },
    uPregOffset: { value: Array.from({ length: N_ANCHORS }, () => new THREE.Vector3()) },
    uPregVesselA: { value: vA },
    uPregVesselB: { value: vB },
    uUtC: { value: new THREE.Vector3() },
    uUtAxis: { value: new THREE.Vector2(1, 0) },
    uUtR: { value: new THREE.Vector4(1, 1, 1, 1) },
    uUtBend: { value: 0 },
  }
}

/** Copies a field state into the uniforms (allocation-free). */
export function writeFieldUniforms(uni: FieldUniforms, st: FieldState) {
  for (let i = 0; i < N_ANCHORS; i++) uni.uPregOffset.value[i].fromArray(st.offsets, i * 3)
  const u = st.uterus
  uni.uUtC.value.set(u.c[0], u.c[1], u.c[2])
  uni.uUtAxis.value.set(u.cosT, u.sinT)
  uni.uUtR.value.set(u.rx, u.rTop, u.rBot, u.rz)
  uni.uUtBend.value = u.bend
}

/** A field that leaves every point where it is (explore mode, before week 4). */
export function zeroFieldUniforms(uni: FieldUniforms) {
  for (const v of uni.uPregOffset.value) v.set(0, 0, 0)
  // a vanishing uterus far away: the clearance never triggers
  uni.uUtC.value.set(0, -100, 0)
  uni.uUtR.value.set(1e-3, 1e-3, 1e-3, 1e-3)
}
