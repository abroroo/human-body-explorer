import * as THREE from 'three'
import type { Vec3 } from './types'

/**
 * A polyline with arc-length parameterisation, per-point lumen radius and parallel-transport
 * frames. Everything that moves along anatomy (bolus, particles, waves) samples one of these.
 */
export class Path3 {
  readonly pts: Float32Array
  readonly rad: Float32Array
  readonly cum: Float32Array
  readonly length: number
  readonly n: number
  private nrm: Float32Array
  private bin: Float32Array

  constructor(points: ArrayLike<number>, radii?: ArrayLike<number>, defaultRadius = 0.05) {
    this.pts = Float32Array.from(points)
    this.n = this.pts.length / 3
    this.rad = radii ? Float32Array.from(radii) : new Float32Array(this.n).fill(defaultRadius)
    this.cum = new Float32Array(this.n)
    let L = 0
    for (let i = 1; i < this.n; i++) {
      const dx = this.pts[i * 3] - this.pts[i * 3 - 3]
      const dy = this.pts[i * 3 + 1] - this.pts[i * 3 - 2]
      const dz = this.pts[i * 3 + 2] - this.pts[i * 3 - 1]
      L += Math.hypot(dx, dy, dz)
      this.cum[i] = L
    }
    this.length = L
    // parallel transport frames
    this.nrm = new Float32Array(this.n * 3)
    this.bin = new Float32Array(this.n * 3)
    const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3()
    this.tangentAtIndex(0, T)
    N.set(0, 0, 1).cross(T)
    if (N.lengthSq() < 1e-6) N.set(1, 0, 0).cross(T)
    N.normalize()
    for (let i = 0; i < this.n; i++) {
      this.tangentAtIndex(i, T)
      N.addScaledVector(T, -N.dot(T)).normalize()
      B.crossVectors(T, N)
      N.toArray(this.nrm, i * 3)
      B.toArray(this.bin, i * 3)
    }
  }

  static fromPoints(points: (Vec3 | THREE.Vector3)[], radius: number | number[] = 0.05) {
    const flat: number[] = []
    for (const p of points) {
      if (p instanceof THREE.Vector3) flat.push(p.x, p.y, p.z)
      else flat.push(p[0], p[1], p[2])
    }
    const r = typeof radius === 'number' ? undefined : radius
    return new Path3(flat, r, typeof radius === 'number' ? radius : 0.05)
  }

  /** Smooth Catmull-Rom path through control points, sampled every `step` units. */
  static spline(ctrl: (Vec3 | THREE.Vector3)[], radius: number | [number, number] = 0.05, step = 0.02, tension = 0.5) {
    const v = ctrl.map((p) => (p instanceof THREE.Vector3 ? p.clone() : new THREE.Vector3(...p)))
    const curve = new THREE.CatmullRomCurve3(v, false, 'catmullrom', tension)
    const n = Math.max(2, Math.ceil(curve.getLength() / step))
    const pts = curve.getSpacedPoints(n)
    const r = typeof radius === 'number' ? pts.map(() => radius) : pts.map((_, i) => radius[0] + (radius[1] - radius[0]) * (i / (pts.length - 1)))
    return Path3.fromPoints(pts, r)
  }

  /** Concatenate paths end-to-start (gaps are bridged with a straight segment). */
  static concat(paths: Path3[]) {
    const p: number[] = []
    const r: number[] = []
    for (const path of paths) {
      for (let i = 0; i < path.n; i++) {
        const x = path.pts[i * 3], y = path.pts[i * 3 + 1], z = path.pts[i * 3 + 2]
        const k = p.length
        if (k >= 3 && Math.hypot(p[k - 3] - x, p[k - 2] - y, p[k - 1] - z) < 1e-5) continue
        p.push(x, y, z)
        r.push(path.rad[i])
      }
    }
    return new Path3(p, r)
  }

  reversed() {
    const p = new Float32Array(this.pts.length)
    const r = new Float32Array(this.n)
    for (let i = 0; i < this.n; i++) {
      const j = this.n - 1 - i
      p[i * 3] = this.pts[j * 3]
      p[i * 3 + 1] = this.pts[j * 3 + 1]
      p[i * 3 + 2] = this.pts[j * 3 + 2]
      r[i] = this.rad[j]
    }
    return new Path3(p, r)
  }

  /** Sub-path between fractions a..b of the arc length. */
  slice(a: number, b: number) {
    const sa = a * this.length, sb = b * this.length
    const p: number[] = [], r: number[] = []
    const tmp = new THREE.Vector3()
    this.at(a, tmp); p.push(tmp.x, tmp.y, tmp.z); r.push(this.radiusAt(a))
    for (let i = 0; i < this.n; i++) {
      if (this.cum[i] > sa && this.cum[i] < sb) {
        p.push(this.pts[i * 3], this.pts[i * 3 + 1], this.pts[i * 3 + 2])
        r.push(this.rad[i])
      }
    }
    this.at(b, tmp); p.push(tmp.x, tmp.y, tmp.z); r.push(this.radiusAt(b))
    return new Path3(p, r)
  }

  point(i: number, out: THREE.Vector3) {
    return out.set(this.pts[i * 3], this.pts[i * 3 + 1], this.pts[i * 3 + 2])
  }

  get start() { return this.point(0, new THREE.Vector3()) }
  get end() { return this.point(this.n - 1, new THREE.Vector3()) }

  private locate(u: number): [number, number] {
    const s = Math.min(Math.max(u, 0), 1) * this.length
    let lo = 0, hi = this.n - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (this.cum[mid] <= s) lo = mid
      else hi = mid
    }
    const seg = this.cum[hi] - this.cum[lo]
    return [lo, seg > 0 ? (s - this.cum[lo]) / seg : 0]
  }

  /** Position at arc-length fraction u in [0,1]. */
  at(u: number, out: THREE.Vector3) {
    const [i, f] = this.locate(u)
    const j = Math.min(i + 1, this.n - 1)
    return out.set(
      this.pts[i * 3] + (this.pts[j * 3] - this.pts[i * 3]) * f,
      this.pts[i * 3 + 1] + (this.pts[j * 3 + 1] - this.pts[i * 3 + 1]) * f,
      this.pts[i * 3 + 2] + (this.pts[j * 3 + 2] - this.pts[i * 3 + 2]) * f,
    )
  }

  radiusAt(u: number) {
    const [i, f] = this.locate(u)
    const j = Math.min(i + 1, this.n - 1)
    return this.rad[i] + (this.rad[j] - this.rad[i]) * f
  }

  private tangentAtIndex(i: number, out: THREE.Vector3) {
    const a = Math.max(0, i - 1), b = Math.min(this.n - 1, i + 1)
    out.set(this.pts[b * 3] - this.pts[a * 3], this.pts[b * 3 + 1] - this.pts[a * 3 + 1], this.pts[b * 3 + 2] - this.pts[a * 3 + 2])
    if (out.lengthSq() < 1e-12) out.set(0, 1, 0)
    return out.normalize()
  }

  tangentAt(u: number, out: THREE.Vector3) {
    const [i] = this.locate(u)
    return this.tangentAtIndex(i, out)
  }

  /** Position offset inside the lumen: (a, b) in [-1,1] scaled by radius*k across the local frame. */
  atOffset(u: number, a: number, b: number, k: number, out: THREE.Vector3) {
    const [i] = this.locate(u)
    this.at(u, out)
    const r = this.radiusAt(u) * k
    out.x += (this.nrm[i * 3] * a + this.bin[i * 3] * b) * r
    out.y += (this.nrm[i * 3 + 1] * a + this.bin[i * 3 + 1] * b) * r
    out.z += (this.nrm[i * 3 + 2] * a + this.bin[i * 3 + 2] * b) * r
    return out
  }

  /** Arc-length fraction of the sample nearest to p. */
  nearestU(p: THREE.Vector3) {
    let best = 0, bd = Infinity
    for (let i = 0; i < this.n; i++) {
      const d = (this.pts[i * 3] - p.x) ** 2 + (this.pts[i * 3 + 1] - p.y) ** 2 + (this.pts[i * 3 + 2] - p.z) ** 2
      if (d < bd) { bd = d; best = i }
    }
    return this.length > 0 ? this.cum[best] / this.length : 0
  }
}

/** A route made of named segments; lets tour data address "segment:fraction" positions. */
export class Route {
  readonly path: Path3
  readonly segments: { name: string; a: number; b: number }[] = []

  constructor(parts: { name: string; path: Path3 }[]) {
    this.path = Path3.concat(parts.map((p) => p.path))
    const total = parts.reduce((s, p) => s + p.path.length, 0)
    let acc = 0
    for (const p of parts) {
      this.segments.push({ name: p.name, a: acc / total, b: (acc + p.path.length) / total })
      acc += p.path.length
    }
  }

  /** "stomach:0.5" -> global fraction; plain numbers pass through. */
  u(addr: string | number): number {
    if (typeof addr === 'number') return addr
    const [name, f] = addr.split(':')
    const seg = this.segments.find((s) => s.name === name)
    if (!seg) throw new Error(`Unknown route segment ${name}`)
    const t = f === undefined ? 0 : parseFloat(f)
    return seg.a + (seg.b - seg.a) * t
  }

  segmentAt(u: number) {
    return this.segments.find((s) => u >= s.a && u <= s.b) ?? this.segments[this.segments.length - 1]
  }
}
