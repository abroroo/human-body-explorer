/**
 * Signed distance to the baby's soft body: the skeleton's primitives smooth-unioned in order.
 * Compiled into one flat array so the mesher can evaluate it hundreds of thousands of times
 * without allocating. Ellipsoids use the usual bound (exact zero set); round cones are exact.
 */
import type { Prim } from './skeleton'

const STRIDE = 20

export interface Sdf {
  data: Float32Array
  n: number
}

export function compileSdf(prims: Prim[]): Sdf {
  const data = new Float32Array(prims.length * STRIDE)
  prims.forEach((p, i) => {
    const o = i * STRIDE
    if (p.kind === 'ell') {
      data[o] = 0
      data.set(p.c, o + 1)
      data.set(p.ex, o + 4)
      data.set(p.ey, o + 7)
      data.set(p.ez, o + 10)
      data[o + 13] = 1 / Math.max(p.r[0], 1e-5)
      data[o + 14] = 1 / Math.max(p.r[1], 1e-5)
      data[o + 15] = 1 / Math.max(p.r[2], 1e-5)
      data[o + 16] = p.k
    } else {
      const bx = p.b[0] - p.a[0], by = p.b[1] - p.a[1], bz = p.b[2] - p.a[2]
      const l2 = Math.max(bx * bx + by * by + bz * bz, 1e-10)
      const rr = p.r1 - p.r2
      data[o] = 1
      data.set(p.a, o + 1)
      data[o + 4] = bx
      data[o + 5] = by
      data[o + 6] = bz
      data[o + 7] = p.r1
      data[o + 8] = p.r2
      data[o + 9] = l2
      data[o + 10] = rr
      data[o + 11] = l2 - rr * rr
      data[o + 12] = 1 / l2
      data[o + 16] = p.k
      // half-angle of the cone side, for its normal
      data[o + 17] = rr / Math.sqrt(l2)
    }
  })
  return { data, n: prims.length }
}

/** Distance to primitive i; if g is given, writes its (unit) gradient at g[gi..gi+2]. */
function prim(D: Float32Array, o: number, x: number, y: number, z: number, g: Float32Array | null, gi: number): number {
  if (D[o] === 0) {
    const dx = x - D[o + 1], dy = y - D[o + 2], dz = z - D[o + 3]
    const lx = dx * D[o + 4] + dy * D[o + 5] + dz * D[o + 6]
    const ly = dx * D[o + 7] + dy * D[o + 8] + dz * D[o + 9]
    const lz = dx * D[o + 10] + dy * D[o + 11] + dz * D[o + 12]
    const ix = D[o + 13], iy = D[o + 14], iz = D[o + 15]
    const ax = lx * ix, ay = ly * iy, az = lz * iz
    const bx = ax * ix, by = ay * iy, bz = az * iz
    const k0 = Math.sqrt(ax * ax + ay * ay + az * az)
    const k1 = Math.sqrt(bx * bx + by * by + bz * bz)
    if (g) {
      const l = k1 || 1
      const nx = bx / l, ny = by / l, nz = bz / l
      g[gi] = nx * D[o + 4] + ny * D[o + 7] + nz * D[o + 10]
      g[gi + 1] = nx * D[o + 5] + ny * D[o + 8] + nz * D[o + 11]
      g[gi + 2] = nx * D[o + 6] + ny * D[o + 9] + nz * D[o + 12]
      if (k1 === 0) {
        g[gi] = 0
        g[gi + 1] = 1
        g[gi + 2] = 0
      }
    }
    if (k1 < 1e-9) return -1 / Math.max(ix, iy, iz)
    return (k0 * (k0 - 1)) / k1
  }
  // round cone (after Inigo Quilez's exact formula)
  const px = x - D[o + 1], py = y - D[o + 2], pz = z - D[o + 3]
  const bx = D[o + 4], by = D[o + 5], bz = D[o + 6]
  const r1 = D[o + 7], r2 = D[o + 8], l2 = D[o + 9], rr = D[o + 10], a2 = D[o + 11], il2 = D[o + 12]
  const yy = px * bx + py * by + pz * bz
  const zz = yy - l2
  const qx = px * l2 - bx * yy, qy = py * l2 - by * yy, qz = pz * l2 - bz * yy
  const x2 = qx * qx + qy * qy + qz * qz
  const y2 = yy * yy * l2
  const z2 = zz * zz * l2
  const k = Math.sign(rr) * rr * rr * x2
  if (Math.sign(zz) * a2 * z2 > k) {
    if (g) setDir(g, gi, px - bx, py - by, pz - bz)
    return Math.sqrt(x2 + z2) * il2 - r2
  }
  if (Math.sign(yy) * a2 * y2 < k) {
    if (g) setDir(g, gi, px, py, pz)
    return Math.sqrt(x2 + y2) * il2 - r1
  }
  if (g) {
    // side: radial direction tilted toward the thin end by the cone's half-angle
    const ql = Math.sqrt(x2) || 1
    const sa = D[o + 17], ca = Math.sqrt(Math.max(0, 1 - sa * sa))
    const il = Math.sqrt(il2)
    g[gi] = (qx / ql) * ca + bx * il * sa
    g[gi + 1] = (qy / ql) * ca + by * il * sa
    g[gi + 2] = (qz / ql) * ca + bz * il * sa
  }
  return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1
}

function setDir(g: Float32Array, i: number, x: number, y: number, z: number) {
  const l = Math.sqrt(x * x + y * y + z * z) || 1
  g[i] = x / l
  g[i + 1] = y / l
  g[i + 2] = z / l
}

/** Distance only (the mesher's grid). */
export function sdfValue(s: Sdf, x: number, y: number, z: number): number {
  const D = s.data
  let d = prim(D, 0, x, y, z, null, 0)
  for (let i = 1; i < s.n; i++) {
    const o = i * STRIDE
    const e = prim(D, o, x, y, z, null, 0)
    const k = D[o + 16]
    if (k <= 0) {
      if (e < d) d = e
      continue
    }
    const h = Math.min(1, Math.max(0, 0.5 + (0.5 * (e - d)) / k))
    d = e + (d - e) * h - k * h * (1 - h)
  }
  return d
}

const gTmp = new Float32Array(6)

/** Distance and gradient (written into g[0..2]). The gradient of a smooth union is the blend of its parts'. */
export function sdfGrad(s: Sdf, x: number, y: number, z: number, g: Float32Array): number {
  const D = s.data
  let d = prim(D, 0, x, y, z, gTmp, 0)
  let gx = gTmp[0], gy = gTmp[1], gz = gTmp[2]
  for (let i = 1; i < s.n; i++) {
    const o = i * STRIDE
    const e = prim(D, o, x, y, z, gTmp, 3)
    const k = D[o + 16]
    let h: number
    if (k <= 0) h = d < e ? 1 : 0
    else h = Math.min(1, Math.max(0, 0.5 + (0.5 * (e - d)) / k))
    d = k <= 0 ? Math.min(d, e) : e + (d - e) * h - k * h * (1 - h)
    gx = gTmp[3] + (gx - gTmp[3]) * h
    gy = gTmp[4] + (gy - gTmp[4]) * h
    gz = gTmp[5] + (gz - gTmp[5]) * h
  }
  g[0] = gx
  g[1] = gy
  g[2] = gz
  return d
}

/**
 * Distance and gradient of the smooth union of only the primitives listed (sorted ascending, as in
 * the full union): a vertex bound to an arm stays on the arm's own surface where the arm rests on
 * the body, instead of fighting the body's surface for the same place.
 */
export function sdfGradSubset(s: Sdf, idx: ArrayLike<number>, n: number, x: number, y: number, z: number, g: Float32Array): number {
  const D = s.data
  let d = prim(D, idx[0] * STRIDE, x, y, z, gTmp, 0)
  let gx = gTmp[0], gy = gTmp[1], gz = gTmp[2]
  for (let j = 1; j < n; j++) {
    const o = idx[j] * STRIDE
    const e = prim(D, o, x, y, z, gTmp, 3)
    const k = D[o + 16]
    const h = k <= 0 ? (d < e ? 1 : 0) : Math.min(1, Math.max(0, 0.5 + (0.5 * (e - d)) / k))
    d = k <= 0 ? Math.min(d, e) : e + (d - e) * h - k * h * (1 - h)
    gx = gTmp[3] + (gx - gTmp[3]) * h
    gy = gTmp[4] + (gy - gTmp[4]) * h
    gz = gTmp[5] + (gz - gTmp[5]) * h
  }
  g[0] = gx
  g[1] = gy
  g[2] = gz
  return d
}

/** Distance from each primitive alone, into out (for skin weights). */
export function primDistances(s: Sdf, x: number, y: number, z: number, out: Float32Array) {
  for (let i = 0; i < s.n; i++) out[i] = prim(s.data, i * STRIDE, x, y, z, null, 0)
}
