/**
 * The uterus as an egg, one definition shared by the mesh (GLSL), the layout, the organ
 * displacement field and the belly (JS). See data/growth.ts for its rows.
 *
 * Frame: ex = +X; ey = the long axis, tilted forward by `tilt`; ez = ey's forward normal.
 * Egg coordinates q of a point: (lx / rx, ly / (ly > 0 ? rTop : rBot), (lz + bend * f(ly)) / rz), where
 * f(ly) = (min(ly, 0) / rBot)^2 shifts the lower half back toward the sacrum. |q| = 1 on the surface.
 */
import type { Vec3 } from '../core/types'
import { UTERUS_ROWS } from './data/growth'
import { deg, weekTable } from './math'

export interface UterusShape {
  /** centre (equator of the egg) */
  c: Vec3
  cosT: number
  sinT: number
  rx: number
  rTop: number
  rBot: number
  rz: number
  bend: number
  wall: number
}

const rows = weekTable(UTERUS_ROWS)
const scratch = {} as ReturnType<typeof rows>

export function newUterusShape(): UterusShape {
  return { c: [0, 0, 0], cosT: 1, sinT: 0, rx: 1, rTop: 1, rBot: 1, rz: 1, bend: 0, wall: 0.05 }
}

/** The uterus at `week`, written into `out` (no allocation when `out` is given). */
export function uterusShape(week: number, out: UterusShape = newUterusShape()): UterusShape {
  const r = rows(week, scratch)
  const t = deg(r.tilt)
  out.cosT = Math.cos(t)
  out.sinT = Math.sin(t)
  out.rx = r.rx
  out.rTop = r.rTop
  out.rBot = r.rBot
  out.rz = r.rz
  out.bend = r.bend
  out.wall = r.wall
  out.c[0] = 0
  out.c[1] = r.fundusY - r.rTop * out.cosT
  out.c[2] = r.cz
  return out
}

/** Egg coordinates of world point p, written into q; returns |q|. */
export function eggCoords(u: UterusShape, px: number, py: number, pz: number, q: Vec3 | Float32Array): number {
  const dx = px - u.c[0], dy = py - u.c[1], dz = pz - u.c[2]
  const ly = dy * u.cosT + dz * u.sinT
  const lz = -dy * u.sinT + dz * u.cosT
  const f = ly < 0 ? ly / u.rBot : 0
  q[0] = dx / u.rx
  q[1] = ly / (ly > 0 ? u.rTop : u.rBot)
  q[2] = (lz + u.bend * f * f) / u.rz
  return Math.hypot(q[0], q[1], q[2])
}

/** World point for egg coordinates q (inverse of eggCoords), written into out. */
export function eggPoint(u: UterusShape, qx: number, qy: number, qz: number, out: Vec3 | Float32Array, inset = 0): Vec3 | Float32Array {
  // `inset` shrinks every radius by a fixed amount (the inner surface of the wall)
  const ly = qy * (qy > 0 ? u.rTop - inset : u.rBot - inset)
  const f = ly < 0 ? ly / u.rBot : 0
  const lx = qx * (u.rx - inset)
  const lz = qz * (u.rz - inset) - u.bend * f * f
  out[0] = u.c[0] + lx
  out[1] = u.c[1] + ly * u.cosT - lz * u.sinT
  out[2] = u.c[2] + ly * u.sinT + lz * u.cosT
  return out
}

/** Outward unit normal of the egg surface at egg direction q (|q| = 1), written into out. */
export function eggNormal(u: UterusShape, qx: number, qy: number, qz: number, out: Vec3 | Float32Array): Vec3 | Float32Array {
  const ry = qy > 0 ? u.rTop : u.rBot
  const ly = qy * ry
  // gradient of |q|^2 in local coordinates, including the bend's dependence on ly
  const f = ly < 0 ? ly / u.rBot : 0
  const gz = qz / u.rz
  const gy = qy / ry + gz * (ly < 0 ? (2 * u.bend * f) / u.rBot : 0)
  const gx = qx / u.rx
  const nx = gx
  const ny = gy * u.cosT - gz * u.sinT
  const nz = gy * u.sinT + gz * u.cosT
  const l = Math.hypot(nx, ny, nz) || 1
  out[0] = nx / l
  out[1] = ny / l
  out[2] = nz / l
  return out
}

/** Fundus (top of the uterus) in world space. */
export const fundusOf = (u: UterusShape): Vec3 => eggPoint(u, 0, 1, 0, [0, 0, 0]) as Vec3

/** GLSL twin of eggCoords / eggPoint / eggNormal. Uniforms: uUtC, uUtAxis (cos, sin), uUtR (rx, rTop, rBot, rz), uUtBend. */
export const GLSL_EGG = /* glsl */ `
uniform vec3 uUtC;
uniform vec2 uUtAxis;
uniform vec4 uUtR;
uniform float uUtBend;
float eggCoords(vec3 p, out vec3 q) {
  vec3 d = p - uUtC;
  float ly = d.y * uUtAxis.x + d.z * uUtAxis.y;
  float lz = -d.y * uUtAxis.y + d.z * uUtAxis.x;
  float f = ly < 0.0 ? ly / uUtR.z : 0.0;
  q = vec3(d.x / uUtR.x, ly / (ly > 0.0 ? uUtR.y : uUtR.z), (lz + uUtBend * f * f) / uUtR.w);
  return length(q);
}
vec3 eggPoint(vec3 q, float inset) {
  float ly = q.y * (q.y > 0.0 ? uUtR.y - inset : uUtR.z - inset);
  float f = ly < 0.0 ? ly / uUtR.z : 0.0;
  float lx = q.x * (uUtR.x - inset);
  float lz = q.z * (uUtR.w - inset) - uUtBend * f * f;
  return uUtC + vec3(lx, ly * uUtAxis.x - lz * uUtAxis.y, ly * uUtAxis.y + lz * uUtAxis.x);
}
vec3 eggNormal(vec3 q) {
  float ry = q.y > 0.0 ? uUtR.y : uUtR.z;
  float ly = q.y * ry;
  float f = ly < 0.0 ? ly / uUtR.z : 0.0;
  float gz = q.z / uUtR.w;
  float gy = q.y / ry + gz * (ly < 0.0 ? 2.0 * uUtBend * f / uUtR.z : 0.0);
  float gx = q.x / uUtR.x;
  return normalize(vec3(gx, gy * uUtAxis.x - gz * uUtAxis.y, gy * uUtAxis.y + gz * uUtAxis.x));
}`

/** Writes the egg uniforms for `u` (allocation-free). */
export function setEggUniforms(
  uni: { uUtC: { value: { set(x: number, y: number, z: number): unknown } }; uUtAxis: { value: { set(x: number, y: number): unknown } }; uUtR: { value: { set(x: number, y: number, z: number, w: number): unknown } }; uUtBend: { value: number } },
  u: UterusShape,
) {
  uni.uUtC.value.set(u.c[0], u.c[1], u.c[2])
  uni.uUtAxis.value.set(u.cosT, u.sinT)
  uni.uUtR.value.set(u.rx, u.rTop, u.rBot, u.rz)
  uni.uUtBend.value = u.bend
}
