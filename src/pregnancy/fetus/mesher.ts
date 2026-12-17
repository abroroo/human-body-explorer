/**
 * One mesh for every stage of the baby (shared topology, so stages blend vertex by vertex):
 *
 * 1. The template: surface nets over the soft body in TEMPLATE_STAGE (arms and legs held away,
 *    so every surface exists once), projected onto the surface and relaxed.
 * 2. Each vertex is bound to its nearest primitives (soft weights).
 * 3. A stage: every vertex follows its primitives from the template pose to the stage's (each
 *    primitive maps its own neighbourhood, like skinning), then is projected onto the stage's soft
 *    body, so joins and creases are exact. Normals are the field's gradient.
 *
 * Pure and allocation-heavy by design: it runs once per quality tier, in a worker (worker.ts).
 */
import type { Vec3 } from '../../core/types'
import type { KeyWeek } from '../../shared/types'
import { MOTION_IDS, PRIM_IDS, buildSkeleton, type MotionId, type Prim, type PrimId } from './skeleton'
import { compileSdf, primDistances, sdfGrad, sdfGradSubset, sdfValue, type Sdf } from './sdf'
import { FETUS_STAGES, TEMPLATE_STAGE, type FetusStage } from './stages'

export type MeshQuality = 'high' | 'low'
/** Grid cell (fraction of the length): about 7k vertices high, 2.5k low. */
export const CELL: Record<MeshQuality, number> = { high: 0.0148, low: 0.024 }
/** Step of the fold march (fraction of the length). */
const AO_STEP = 0.022

export interface FetusTemplate {
  quality: MeshQuality
  positions: Float32Array
  index: Uint32Array
  /** 8 weights per vertex, in MOTION_IDS order */
  motion: Float32Array
  /** how thin the body is there (0 torso .. 1 fingers), for light passing through */
  thin: Float32Array
  /** top-3 primitive bindings: indices and weights */
  bindPrim: Uint8Array
  bindW: Float32Array
}

export interface FetusStageMesh {
  week: KeyWeek
  positions: Float32Array
  normals: Float32Array
  /** closed eyes on the surface: left inner, left outer, right inner, right outer */
  eyes: Float32Array
  /** how enclosed each vertex is by other parts of the body (0 open .. 1 deep in a fold) */
  ao: Float32Array
}

const PRIM_INDEX = Object.fromEntries(PRIM_IDS.map((id, i) => [id, i])) as Record<PrimId, number>

/** Which idle-motion channels each primitive belongs to (weight). */
const MOTION_OF: Partial<Record<PrimId, Partial<Record<MotionId, number>>>> = {
  head: { head: 1 }, face: { head: 1 }, nose: { head: 1 }, neck: { head: 0.45 },
  chest: { breath: 1 }, belly: { breath: 0.6 }, rump: { breath: 0.15 },
  upperArmL: { armL: 1 }, foreArmL: { armL: 1 }, handL: { armL: 1 },
  upperArmR: { armR: 1 }, foreArmR: { armR: 1 }, handR: { armR: 1 },
  thighL: { legL: 1 }, shinL: { legL: 1, kneeL: 1 }, footL: { legL: 1, kneeL: 1 },
  thighR: { legR: 1 }, shinR: { legR: 1, kneeR: 1 }, footR: { legR: 1, kneeR: 1 },
}
const THIN_OF: Record<PrimId, number> = {
  rump: 0.25, belly: 0.2, chest: 0.25, neck: 0.5, head: 0.35, face: 0.5, nose: 0.9,
  upperArmL: 0.7, foreArmL: 0.85, handL: 1, upperArmR: 0.7, foreArmR: 0.85, handR: 1,
  thighL: 0.65, shinL: 0.8, footL: 1, thighR: 0.65, shinR: 0.8, footR: 1,
}

function bounds(prims: Prim[], margin: number) {
  const lo: Vec3 = [Infinity, Infinity, Infinity], hi: Vec3 = [-Infinity, -Infinity, -Infinity]
  const grow = (p: Vec3, r: number) => {
    for (let a = 0; a < 3; a++) {
      lo[a] = Math.min(lo[a], p[a] - r - margin)
      hi[a] = Math.max(hi[a], p[a] + r + margin)
    }
  }
  for (const p of prims) {
    if (p.kind === 'ell') grow(p.c, Math.max(...p.r))
    else {
      grow(p.a, p.r1)
      grow(p.b, p.r2)
    }
  }
  return { lo, hi }
}

/** Samples the field on a grid, exactly only near the surface (coarse pass first). */
function sampleGrid(sdf: Sdf, lo: Vec3, h: number, n: [number, number, number]) {
  const [nx, ny, nz] = n
  const v = new Float32Array(nx * ny * nz)
  const C = 4
  const cx = Math.ceil((nx - 1) / C) + 1, cy = Math.ceil((ny - 1) / C) + 1, cz = Math.ceil((nz - 1) / C) + 1
  const cv = new Float32Array(cx * cy * cz)
  for (let k = 0; k < cz; k++)
    for (let j = 0; j < cy; j++)
      for (let i = 0; i < cx; i++) cv[i + cx * (j + cy * k)] = sdfValue(sdf, lo[0] + i * C * h, lo[1] + j * C * h, lo[2] + k * C * h)
  const band = C * h * 1.9
  for (let K = 0; K < cz - 1; K++)
    for (let J = 0; J < cy - 1; J++)
      for (let I = 0; I < cx - 1; I++) {
        let near = false
        let sign = 0
        for (let c = 0; c < 8; c++) {
          const val = cv[I + (c & 1) + cx * (J + ((c >> 1) & 1) + cy * (K + ((c >> 2) & 1)))]
          if (Math.abs(val) < band) near = true
          sign += val < 0 ? -1 : 1
        }
        if (!near && Math.abs(sign) !== 8) near = true
        const fill = sign < 0 ? -1 : 1
        for (let k = K * C; k <= Math.min(nz - 1, K * C + C); k++)
          for (let j = J * C; j <= Math.min(ny - 1, J * C + C); j++)
            for (let i = I * C; i <= Math.min(nx - 1, I * C + C); i++) {
              const idx = i + nx * (j + ny * k)
              v[idx] = near ? sdfValue(sdf, lo[0] + i * h, lo[1] + j * h, lo[2] + k * h) : fill * band
            }
      }
  return v
}

/** Surface nets: one vertex per sign-changing cell, one quad per sign-changing grid edge. */
function surfaceNets(v: Float32Array, lo: Vec3, h: number, n: [number, number, number]) {
  const [nx, ny, nz] = n
  const cellIdx = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1)
  const pos: number[] = []
  const at = (i: number, j: number, k: number) => v[i + nx * (j + ny * k)]
  const EDGES = [
    [0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7],
  ]
  const cv = new Float32Array(8)
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let mask = 0
        for (let c = 0; c < 8; c++) {
          cv[c] = at(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))
          if (cv[c] < 0) mask |= 1 << c
        }
        if (mask === 0 || mask === 255) continue
        let sx = 0, sy = 0, sz = 0, cnt = 0
        for (const [a, b] of EDGES) {
          const va = cv[a], vb = cv[b]
          if (va < 0 === vb < 0) continue
          const t = va / (va - vb)
          sx += (a & 1) + (((b & 1) - (a & 1)) * t)
          sy += ((a >> 1) & 1) + ((((b >> 1) & 1) - ((a >> 1) & 1)) * t)
          sz += ((a >> 2) & 1) + ((((b >> 2) & 1) - ((a >> 2) & 1)) * t)
          cnt++
        }
        cellIdx[i + (nx - 1) * (j + (ny - 1) * k)] = pos.length / 3
        pos.push(lo[0] + (i + sx / cnt) * h, lo[1] + (j + sy / cnt) * h, lo[2] + (k + sz / cnt) * h)
      }
  const cell = (i: number, j: number, k: number) => cellIdx[i + (nx - 1) * (j + (ny - 1) * k)]
  const idx: number[] = []
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (flip) [b, d] = [d, b]
    // split along the shorter diagonal
    const dac = dist2(pos, a, c), dbd = dist2(pos, b, d)
    if (dac <= dbd) idx.push(a, b, c, a, c, d)
    else idx.push(a, b, d, b, c, d)
  }
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const v0 = at(i, j, k) < 0
        if (i < nx - 1 && j > 0 && k > 0 && j < ny - 1 && k < nz - 1 && v0 !== at(i + 1, j, k) < 0)
          quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k), !v0)
        if (j < ny - 1 && i > 0 && k > 0 && i < nx - 1 && k < nz - 1 && v0 !== at(i, j + 1, k) < 0)
          quad(cell(i - 1, j, k - 1), cell(i - 1, j, k), cell(i, j, k), cell(i, j, k - 1), !v0)
        if (k < nz - 1 && i > 0 && j > 0 && i < nx - 1 && j < ny - 1 && v0 !== at(i, j, k + 1) < 0)
          quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k), !v0)
      }
  return { positions: Float32Array.from(pos), index: Uint32Array.from(idx) }
}

function dist2(p: number[] | Float32Array, a: number, b: number) {
  const dx = p[a * 3] - p[b * 3], dy = p[a * 3 + 1] - p[b * 3 + 1], dz = p[a * 3 + 2] - p[b * 3 + 2]
  return dx * dx + dy * dy + dz * dz
}

const g3 = new Float32Array(3)

/** A field with gradient: the whole body, or the union of one vertex's own primitives. */
type Field = (x: number, y: number, z: number, g: Float32Array, v: number) => number

/** Newton steps onto the zero set of the field. */
function project(sdf: Sdf | Field, p: Float32Array, i: number, iters: number, maxStep: number) {
  const f: Field = typeof sdf === 'function' ? sdf : (x, y, z, g) => sdfGrad(sdf, x, y, z, g)
  for (let it = 0; it < iters; it++) {
    const d = f(p[i], p[i + 1], p[i + 2], g3, i / 3)
    if (Math.abs(d) < 1e-6) break
    const gl = g3[0] * g3[0] + g3[1] * g3[1] + g3[2] * g3[2] || 1
    let s = d / gl
    s = Math.max(-maxStep, Math.min(maxStep, s))
    p[i] -= g3[0] * s
    p[i + 1] -= g3[1] * s
    p[i + 2] -= g3[2] * s
  }
}

function neighbours(index: Uint32Array, nv: number) {
  const sets: Set<number>[] = Array.from({ length: nv }, () => new Set())
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t], b = index[t + 1], c = index[t + 2]
    sets[a].add(b).add(c)
    sets[b].add(a).add(c)
    sets[c].add(a).add(b)
  }
  const start = new Uint32Array(nv + 1)
  for (let i = 0; i < nv; i++) start[i + 1] = start[i] + sets[i].size
  const list = new Uint32Array(start[nv])
  for (let i = 0; i < nv; i++) list.set([...sets[i]], start[i])
  return { start, list }
}

/** Laplacian relaxation pulled back onto the surface: even triangles without changing the shape. */
function relax(sdf: Sdf | Field, p: Float32Array, nb: { start: Uint32Array; list: Uint32Array }, iters: number) {
  const nv = p.length / 3
  const tmp = new Float32Array(p.length)
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < nv; i++) {
      let sx = 0, sy = 0, sz = 0
      const s = nb.start[i], e = nb.start[i + 1]
      for (let k = s; k < e; k++) {
        const j = nb.list[k]
        sx += p[j * 3]
        sy += p[j * 3 + 1]
        sz += p[j * 3 + 2]
      }
      const c = Math.max(1, e - s)
      tmp[i * 3] = p[i * 3] + (sx / c - p[i * 3]) * 0.5
      tmp[i * 3 + 1] = p[i * 3 + 1] + (sy / c - p[i * 3 + 1]) * 0.5
      tmp[i * 3 + 2] = p[i * 3 + 2] + (sz / c - p[i * 3 + 2]) * 0.5
    }
    p.set(tmp)
    for (let i = 0; i < nv; i++) project(sdf, p, i * 3, 3, 0.05)
  }
}

/** Mean edge length around each vertex. */
function edgeLengths(p: Float32Array, nb: { start: Uint32Array; list: Uint32Array }): Float32Array {
  const nv = p.length / 3
  const out = new Float32Array(nv)
  for (let i = 0; i < nv; i++) {
    let sum = 0
    const s = nb.start[i], e = nb.start[i + 1]
    for (let k = s; k < e; k++) sum += Math.sqrt(dist2(p, i, nb.list[k]))
    out[i] = sum / Math.max(1, e - s)
  }
  return out
}

/**
 * Where a vertex settled on a different surface than its neighbours (a stretched blade of
 * triangles at a tight joint), pull it back among them and settle it again.
 */
function untangle(field: Field, rest: Float32Array, p: Float32Array, nb: { start: Uint32Array; list: Uint32Array }, step: number) {
  const nv = p.length / 3
  const base = edgeLengths(rest, nb)
  let scale = 0
  const now = edgeLengths(p, nb)
  for (let i = 0; i < nv; i++) scale += now[i] / Math.max(1e-6, base[i])
  scale /= nv
  for (let pass = 0; pass < 6; pass++) {
    const len = edgeLengths(p, nb)
    let moved = 0
    for (let i = 0; i < nv; i++) {
      if (len[i] < base[i] * scale * 2.2) continue
      let sx = 0, sy = 0, sz = 0
      const s = nb.start[i], e = nb.start[i + 1]
      for (let k = s; k < e; k++) {
        const j = nb.list[k]
        sx += p[j * 3]
        sy += p[j * 3 + 1]
        sz += p[j * 3 + 2]
      }
      const c = Math.max(1, e - s)
      p[i * 3] = sx / c
      p[i * 3 + 1] = sy / c
      p[i * 3 + 2] = sz / c
      project(field, p, i * 3, 6, step)
      moved++
    }
    if (!moved) break
  }
}

export function buildTemplate(quality: MeshQuality): FetusTemplate {
  const sk = buildSkeleton(TEMPLATE_STAGE)
  const sdf = compileSdf(sk.prims)
  const h = CELL[quality]
  const { lo, hi } = bounds(sk.prims, h * 3)
  const n: [number, number, number] = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a]) / h) + 1) as [number, number, number]
  const grid = sampleGrid(sdf, lo, h, n)
  const { positions, index } = surfaceNets(grid, lo, h, n)
  const nv = positions.length / 3
  for (let i = 0; i < nv; i++) project(sdf, positions, i * 3, 4, h)
  relax(sdf, positions, neighbours(index, nv), 2)

  // bind each vertex to its three nearest primitives
  const np = sk.prims.length
  const d = new Float32Array(np)
  const bindPrim = new Uint8Array(nv * 3)
  const bindW = new Float32Array(nv * 3)
  const motion = new Float32Array(nv * MOTION_IDS.length)
  const thin = new Float32Array(nv)
  const tau = 0.012
  for (let v = 0; v < nv; v++) {
    primDistances(sdf, positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2], d)
    const order = [0, 1, 2]
    // three smallest
    const best = [Infinity, Infinity, Infinity]
    for (let i = 0; i < np; i++) {
      const x = d[i]
      if (x < best[2]) {
        if (x < best[0]) {
          best.splice(0, 0, x)
          order.splice(0, 0, i)
        } else if (x < best[1]) {
          best.splice(1, 0, x)
          order.splice(1, 0, i)
        } else {
          best.splice(2, 0, x)
          order.splice(2, 0, i)
        }
        best.length = 3
        order.length = 3
      }
    }
    let sum = 0
    const w = [0, 0, 0]
    for (let s = 0; s < 3; s++) {
      w[s] = Math.exp(-(best[s] - best[0]) / tau)
      sum += w[s]
    }
    for (let s = 0; s < 3; s++) {
      bindPrim[v * 3 + s] = order[s]
      bindW[v * 3 + s] = w[s] / sum
      const id = PRIM_IDS[order[s]]
      const m = MOTION_OF[id]
      if (m) for (const [ch, k] of Object.entries(m)) motion[v * MOTION_IDS.length + MOTION_IDS.indexOf(ch as MotionId)] += (k as number) * (w[s] / sum)
      thin[v] += THIN_OF[id] * (w[s] / sum)
    }
  }
  return { quality, positions, index, motion, thin, bindPrim, bindW }
}

/** Where a template point near primitive `t` goes when that primitive becomes `s`. */
function mapThrough(t: Prim, s: Prim, x: number, y: number, z: number, out: Float32Array, o: number, w: number) {
  if (t.kind === 'ell' && s.kind === 'ell') {
    const dx = x - t.c[0], dy = y - t.c[1], dz = z - t.c[2]
    const lx = (dx * t.ex[0] + dy * t.ex[1] + dz * t.ex[2]) * (s.r[0] / t.r[0])
    const ly = (dx * t.ey[0] + dy * t.ey[1] + dz * t.ey[2]) * (s.r[1] / t.r[1])
    const lz = (dx * t.ez[0] + dy * t.ez[1] + dz * t.ez[2]) * (s.r[2] / t.r[2])
    for (let a = 0; a < 3; a++) out[o + a] += w * (s.c[a] + s.ex[a] * lx + s.ey[a] * ly + s.ez[a] * lz)
    return
  }
  if (t.kind === 'cone' && s.kind === 'cone') {
    const tf = coneFrame(t), sf = coneFrame(s)
    const dx = x - t.a[0], dy = y - t.a[1], dz = z - t.a[2]
    const ax = dx * tf.y[0] + dy * tf.y[1] + dz * tf.y[2]
    const h = ax / tf.len
    const hc = Math.min(1, Math.max(0, h))
    const k = (s.r1 + (s.r2 - s.r1) * hc) / Math.max(1e-6, t.r1 + (t.r2 - t.r1) * hc)
    const rx = (dx * tf.x[0] + dy * tf.x[1] + dz * tf.x[2]) * k
    const rz = (dx * tf.z[0] + dy * tf.z[1] + dz * tf.z[2]) * k
    const axial = h > 1 ? sf.len + (ax - tf.len) * (s.r2 / Math.max(1e-6, t.r2)) : h < 0 ? ax * (s.r1 / Math.max(1e-6, t.r1)) : h * sf.len
    for (let a = 0; a < 3; a++) out[o + a] += w * (s.a[a] + sf.y[a] * axial + sf.x[a] * rx + sf.z[a] * rz)
    return
  }
  throw new Error('mapThrough: primitive kinds differ between template and stage')
}

function coneFrame(c: Extract<Prim, { kind: 'cone' }>) {
  const by = [c.b[0] - c.a[0], c.b[1] - c.a[1], c.b[2] - c.a[2]]
  const len = Math.hypot(by[0], by[1], by[2]) || 1e-6
  const y = by.map((v) => v / len)
  const sd = c.side[0] * y[0] + c.side[1] * y[1] + c.side[2] * y[2]
  let x = [c.side[0] - y[0] * sd, c.side[1] - y[1] * sd, c.side[2] - y[2] * sd]
  let xl = Math.hypot(x[0], x[1], x[2])
  if (xl < 1e-6) {
    x = Math.abs(y[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]
    const d2 = x[0] * y[0] + x[1] * y[1] + x[2] * y[2]
    x = [x[0] - y[0] * d2, x[1] - y[1] * d2, x[2] - y[2] * d2]
    xl = Math.hypot(x[0], x[1], x[2])
  }
  x = x.map((v) => v / xl)
  const z = [y[1] * x[2] - y[2] * x[1], y[2] * x[0] - y[0] * x[2], y[0] * x[1] - y[1] * x[0]]
  return { len, x, y, z }
}

/** Positions, normals and eye lines of one stage on the shared template. */
export function buildStage(tpl: FetusTemplate, week: KeyWeek, stage: FetusStage = FETUS_STAGES[week]): FetusStageMesh {
  const tSk = buildSkeleton(TEMPLATE_STAGE)
  const sSk = buildSkeleton(stage)
  const sdf = compileSdf(sSk.prims)
  const nv = tpl.positions.length / 3
  const out = new Float32Array(nv * 3)
  const P = tpl.positions
  for (let v = 0; v < nv; v++) {
    for (let s = 0; s < 3; s++) {
      const w = tpl.bindW[v * 3 + s]
      if (w < 1e-4) continue
      const pi = tpl.bindPrim[v * 3 + s]
      mapThrough(tSk.prims[pi], sSk.prims[pi], P[v * 3], P[v * 3 + 1], P[v * 3 + 2], out, v * 3, w)
    }
  }
  // each vertex settles on the soft union of its own primitives (sorted, as in the full union)
  const own = new Uint8Array(nv * 3)
  for (let v = 0; v < nv; v++) {
    const a = [tpl.bindPrim[v * 3], tpl.bindPrim[v * 3 + 1], tpl.bindPrim[v * 3 + 2]].sort((x, y) => x - y)
    own.set(a, v * 3)
  }
  const ownField: Field = (x, y, z, g, v) => sdfGradSubset(sdf, own.subarray(v * 3, v * 3 + 3), 3, x, y, z, g)
  const step = CELL[tpl.quality] * 3
  for (let v = 0; v < nv; v++) project(ownField, out, v * 3, 14, step)
  // even out triangles squeezed at bends
  const nb = neighbours(tpl.index, nv)
  relax(ownField, out, nb, 2)
  for (let v = 0; v < nv; v++) project(ownField, out, v * 3, 8, step)
  untangle(ownField, tpl.positions, out, nb, step)
  const normals = new Float32Array(nv * 3)
  for (let v = 0; v < nv; v++) {
    ownField(out[v * 3], out[v * 3 + 1], out[v * 3 + 2], g3, v)
    const l = Math.hypot(g3[0], g3[1], g3[2]) || 1
    normals[v * 3] = g3[0] / l
    normals[v * 3 + 1] = g3[1] / l
    normals[v * 3 + 2] = g3[2] / l
  }
  // folds: how much of the whole soft body lies just outside each vertex (a short march along its normal)
  const ao = new Float32Array(nv)
  for (let v = 0; v < nv; v++) {
    let occ = 0, wsum = 0
    for (let i = 1; i <= 5; i++) {
      const h = AO_STEP * i
      const d = sdfValue(sdf, out[v * 3] + normals[v * 3] * h, out[v * 3 + 1] + normals[v * 3 + 1] * h, out[v * 3 + 2] + normals[v * 3 + 2] * h)
      const w = 1 / i
      occ += (w * Math.max(0, h - d)) / h
      wsum += w
    }
    ao[v] = Math.min(1, (occ / wsum) * 1.4)
  }
  const eyes = new Float32Array(12)
  sSk.eyes.forEach((e, i) => {
    eyes.set(e, i * 3)
    project(sdf, eyes, i * 3, 8, 0.05)
  })
  return { week, positions: out, normals, eyes, ao }
}

export { PRIM_INDEX }
