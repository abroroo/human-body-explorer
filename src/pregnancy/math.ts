/**
 * Small pure helpers shared by the pregnancy modules: table interpolation by week and a few vector
 * operations on plain tuples. No three.js here, so the fetus worker can import it.
 */
import type { Vec3 } from '../core/types'

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export const deg = (d: number) => (d * Math.PI) / 180

export const v3 = (x = 0, y = 0, z = 0): Vec3 => [x, y, z]
export const vadd = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const vsub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const vscale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s]
export const vmad = (a: Vec3, b: Vec3, s: number): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]
export const vdot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const vlen = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
export const vnorm = (a: Vec3): Vec3 => {
  const l = vlen(a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
export const vcross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const vlerp = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]

/**
 * Monotone cubic interpolation (Fritsch–Carlson) of y over sorted x: smooth while scrubbing, never
 * overshoots between table rows, clamps outside the table. Precomputes the tangents once.
 */
export function monotone(xs: readonly number[], ys: readonly number[]): (x: number) => number {
  const n = xs.length
  if (n !== ys.length || n < 2) throw new Error('monotone: need matching tables of 2+ rows')
  const d: number[] = []
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]))
  const m: number[] = [d[0]]
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2)
  m.push(d[n - 2])
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0
      m[i + 1] = 0
      continue
    }
    const a = m[i] / d[i], b = m[i + 1] / d[i]
    const s = a * a + b * b
    if (s > 9) {
      const t = 3 / Math.sqrt(s)
      m[i] = t * a * d[i]
      m[i + 1] = t * b * d[i]
    }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0]
    if (x >= xs[n - 1]) return ys[n - 1]
    let i = 0
    while (i < n - 2 && x > xs[i + 1]) i++
    const h = xs[i + 1] - xs[i]
    const t = (x - xs[i]) / h
    const t2 = t * t, t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]
  }
}

/**
 * A table of numeric rows keyed by week, interpolated column by column with monotone cubics.
 * `rows` maps a week to an object of numbers; every row must have the same keys. Pass `out` to
 * reuse an object (no allocation, for per-frame use).
 */
export function weekTable<K extends string>(rows: Record<number, Record<K, number>>): (week: number, out?: Record<K, number>) => Record<K, number> {
  const weeks = Object.keys(rows)
    .map(Number)
    .sort((a, b) => a - b)
  const keys = Object.keys(rows[weeks[0]]) as K[]
  const fns = {} as Record<K, (x: number) => number>
  for (const k of keys) {
    const ys = weeks.map((w) => {
      const v = rows[w][k]
      if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`weekTable: row ${w} lacks ${k}`)
      return v
    })
    fns[k] = monotone(weeks, ys)
  }
  return (week: number, out = {} as Record<K, number>) => {
    for (const k of keys) out[k] = fns[k](week)
    return out
  }
}

/** Unit quaternion [x, y, z, w] from intrinsic Y (yaw), then X (pitch), then Z (roll), in degrees. */
export function quatFromYXZ(yaw: number, pitch: number, roll: number): [number, number, number, number] {
  const [y, x, z] = [deg(yaw) / 2, deg(pitch) / 2, deg(roll) / 2]
  const c1 = Math.cos(x), c2 = Math.cos(y), c3 = Math.cos(z)
  const s1 = Math.sin(x), s2 = Math.sin(y), s3 = Math.sin(z)
  // same convention as THREE.Euler order 'YXZ'
  return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3, c1 * c2 * c3 + s1 * s2 * s3]
}

export function quatSlerp(a: readonly number[], b: readonly number[], t: number): [number, number, number, number] {
  let [bx, by, bz, bw] = b
  let cos = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw
  if (cos < 0) {
    cos = -cos
    bx = -bx
    by = -by
    bz = -bz
    bw = -bw
  }
  let k0 = 1 - t, k1 = t
  if (cos < 0.9995) {
    const th = Math.acos(cos), s = Math.sin(th)
    k0 = Math.sin((1 - t) * th) / s
    k1 = Math.sin(t * th) / s
  }
  const out: [number, number, number, number] = [a[0] * k0 + bx * k1, a[1] * k0 + by * k1, a[2] * k0 + bz * k1, a[3] * k0 + bw * k1]
  const l = Math.hypot(...out) || 1
  return [out[0] / l, out[1] / l, out[2] / l, out[3] / l]
}

/** Rotates v by unit quaternion q. */
export function quatRotate(q: readonly number[], v: Vec3): Vec3 {
  const [qx, qy, qz, qw] = q
  const [x, y, z] = v
  const ix = qw * x + qy * z - qz * y
  const iy = qw * y + qz * x - qx * z
  const iz = qw * z + qx * y - qy * x
  const iw = -qx * x - qy * y - qz * z
  return [ix * qw + iw * -qx + iy * -qz - iz * -qy, iy * qw + iw * -qy + iz * -qx - ix * -qz, iz * qw + iw * -qz + ix * -qy - iy * -qx]
}

/**
 * Uniform Catmull-Rom with tension, the curve THREE.CatmullRomCurve3 draws for curveType
 * 'catmullrom' (used by Path3.spline). Evaluates at global parameter u in [0, 1] into `out`
 * without allocating, so the renderer can sweep tubes along the same curves as the layout's paths.
 */
export function catmullRom(ctrl: ArrayLike<number>, n: number, u: number, tension: number, out: Float32Array | number[], o = 0) {
  const p = (n - 1) * Math.min(Math.max(u, 0), 1)
  let i = Math.floor(p)
  let w = p - i
  if (i >= n - 1) {
    i = n - 2
    w = 1
  }
  const i0 = i - 1, i1 = i, i2 = i + 1, i3 = i + 2
  for (let c = 0; c < 3; c++) {
    const x1 = ctrl[i1 * 3 + c], x2 = ctrl[i2 * 3 + c]
    // THREE extrapolates the missing end points by reflection
    const x0 = i0 >= 0 ? ctrl[i0 * 3 + c] : 2 * x1 - x2
    const x3 = i3 < n ? ctrl[i3 * 3 + c] : 2 * x2 - x1
    const t0 = tension * (x2 - x0), t1 = tension * (x3 - x1)
    const c0 = x1, c1 = t0, c2 = -3 * x1 + 3 * x2 - 2 * t0 - t1, c3 = 2 * x1 - 2 * x2 + t0 + t1
    out[o + c] = c0 + c1 * w + c2 * w * w + c3 * w * w * w
  }
}
