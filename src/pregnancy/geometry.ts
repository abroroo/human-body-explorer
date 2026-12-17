/**
 * Geometry for the pregnancy parts that change with the week. Everything updates in place (fixed
 * vertex counts, preallocated arrays), so scrubbing the week allocates nothing per frame.
 */
import * as THREE from 'three'
import { catmullRom } from './math'

/**
 * A tube swept along a Catmull-Rom curve through control points: the same curve Path3.spline
 * makes from them (layout.ts), so particles on the layout's path run inside it.
 * uv: x = arc length (scene units), y = angle around (0..1).
 */
export class Tube {
  readonly geometry = new THREE.BufferGeometry()
  private readonly pos: Float32Array
  private readonly nor: Float32Array
  private readonly uv: Float32Array
  private readonly pts: Float32Array
  private readonly frames: Float32Array

  constructor(
    readonly segments: number,
    readonly radial: number,
  ) {
    const nv = (segments + 1) * (radial + 1)
    this.pos = new Float32Array(nv * 3)
    this.nor = new Float32Array(nv * 3)
    this.uv = new Float32Array(nv * 2)
    this.pts = new Float32Array((segments + 1) * 3)
    this.frames = new Float32Array((segments + 1) * 6)
    const idx: number[] = []
    for (let i = 0; i < segments; i++)
      for (let j = 0; j < radial; j++) {
        const a = i * (radial + 1) + j, b = a + radial + 1
        idx.push(a, b, a + 1, a + 1, b, b + 1)
      }
    this.geometry.setIndex(idx)
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage))
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage))
  }

  /**
   * Re-sweeps the tube through `n` control points with radius r(u), u in [0, 1]. `coil` twists the
   * surface like a soft rope: three strands, `amp` of the radius, `rate` turns per scene unit.
   */
  update(ctrl: ArrayLike<number>, n: number, radius: (u: number) => number, coil?: { amp: number; rate: number }) {
    const S = this.segments, R = this.radial
    const P = this.pts, F = this.frames
    for (let i = 0; i <= S; i++) catmullRom(ctrl, n, i / S, 0.5, P, i * 3)
    // parallel transport: N starts perpendicular to the first tangent, then follows the curve
    let tx = P[3] - P[0], ty = P[4] - P[1], tz = P[5] - P[2]
    let tl = Math.hypot(tx, ty, tz) || 1
    tx /= tl
    ty /= tl
    tz /= tl
    let nx = 0, ny = 0, nz = 1
    if (Math.abs(tz) > 0.9) {
      nx = 1
      nz = 0
    }
    let d = nx * tx + ny * ty + nz * tz
    nx -= tx * d
    ny -= ty * d
    nz -= tz * d
    let nl = Math.hypot(nx, ny, nz) || 1
    nx /= nl
    ny /= nl
    nz /= nl
    let len = 0
    for (let i = 0; i <= S; i++) {
      const a = Math.max(0, i - 1), b = Math.min(S, i + 1)
      tx = P[b * 3] - P[a * 3]
      ty = P[b * 3 + 1] - P[a * 3 + 1]
      tz = P[b * 3 + 2] - P[a * 3 + 2]
      tl = Math.hypot(tx, ty, tz) || 1
      tx /= tl
      ty /= tl
      tz /= tl
      d = nx * tx + ny * ty + nz * tz
      nx -= tx * d
      ny -= ty * d
      nz -= tz * d
      nl = Math.hypot(nx, ny, nz) || 1
      nx /= nl
      ny /= nl
      nz /= nl
      F[i * 6] = nx
      F[i * 6 + 1] = ny
      F[i * 6 + 2] = nz
      // binormal = t x n
      F[i * 6 + 3] = ty * nz - tz * ny
      F[i * 6 + 4] = tz * nx - tx * nz
      F[i * 6 + 5] = tx * ny - ty * nx
      if (i > 0) len += Math.hypot(P[i * 3] - P[i * 3 - 3], P[i * 3 + 1] - P[i * 3 - 2], P[i * 3 + 2] - P[i * 3 - 1])
      const r = radius(i / S)
      for (let j = 0; j <= R; j++) {
        const ang = (j / R) * Math.PI * 2
        const c = Math.cos(ang), s = Math.sin(ang)
        const vx = F[i * 6] * c + F[i * 6 + 3] * s
        const vy = F[i * 6 + 1] * c + F[i * 6 + 4] * s
        const vz = F[i * 6 + 2] * c + F[i * 6 + 5] * s
        const k = i * (R + 1) + j
        const rr = coil ? r * (1 + coil.amp * Math.sin(3 * ang - len * coil.rate * Math.PI * 2)) : r
        this.pos[k * 3] = P[i * 3] + vx * rr
        this.pos[k * 3 + 1] = P[i * 3 + 1] + vy * rr
        this.pos[k * 3 + 2] = P[i * 3 + 2] + vz * rr
        this.nor[k * 3] = vx
        this.nor[k * 3 + 1] = vy
        this.nor[k * 3 + 2] = vz
        this.uv[k * 2] = len
        this.uv[k * 2 + 1] = j / R
      }
    }
    this.geometry.attributes.position.needsUpdate = true
    this.geometry.attributes.normal.needsUpdate = true
    this.geometry.attributes.uv.needsUpdate = true
    this.geometry.computeBoundingSphere()
  }
}

/** Accumulates face normals into the normal attribute of an indexed geometry (allocation-free). */
export function normalsInPlace(geometry: THREE.BufferGeometry) {
  const pos = geometry.attributes.position.array as Float32Array
  const nor = geometry.attributes.normal.array as Float32Array
  const idx = geometry.index!.array
  nor.fill(0)
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3
    const e1x = pos[b] - pos[a], e1y = pos[b + 1] - pos[a + 1], e1z = pos[b + 2] - pos[a + 2]
    const e2x = pos[c] - pos[a], e2y = pos[c + 1] - pos[a + 1], e2z = pos[c + 2] - pos[a + 2]
    const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x
    nor[a] += nx
    nor[a + 1] += ny
    nor[a + 2] += nz
    nor[b] += nx
    nor[b + 1] += ny
    nor[b + 2] += nz
    nor[c] += nx
    nor[c + 1] += ny
    nor[c + 2] += nz
  }
  for (let i = 0; i < nor.length; i += 3) {
    const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1
    nor[i] /= l
    nor[i + 1] /= l
    nor[i + 2] /= l
  }
  geometry.attributes.normal.needsUpdate = true
}
