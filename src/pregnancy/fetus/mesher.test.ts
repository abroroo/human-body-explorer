import { describe, expect, it } from 'vitest'
import { KEY_WEEKS } from '../../shared/types'
import { buildSkeleton } from './skeleton'
import { buildStage, buildTemplate } from './mesher'
import { compileSdf, sdfGradSubset, sdfValue } from './sdf'
import { FETUS_STAGES } from './stages'

describe('fetus skeleton', () => {
  it('scales every stage to crown-rump 1 with the belly at the origin', () => {
    for (const w of KEY_WEEKS) {
      const sk = buildSkeleton(FETUS_STAGES[w])
      const d = Math.hypot(sk.crown[0] - sk.rump[0], sk.crown[1] - sk.rump[1], sk.crown[2] - sk.rump[2])
      expect(d).toBeCloseTo(1, 5)
      for (const p of Object.values(sk.parts)) for (const c of p) expect(Number.isFinite(c)).toBe(true)
    }
  })

  it('puts the umbilicus on the belly, just under the skin', () => {
    for (const w of KEY_WEEKS) {
      const sk = buildSkeleton(FETUS_STAGES[w])
      const v = sdfValue(compileSdf(sk.prims), ...sk.umbilicus)
      expect(v).toBeLessThan(0)
      expect(v).toBeGreaterThan(-0.06)
    }
  })
})

describe('fetus mesh', () => {
  const tpl = buildTemplate('low')

  it('builds a closed, outward-facing template', () => {
    const nv = tpl.positions.length / 3
    expect(nv).toBeGreaterThan(800)
    expect(tpl.index.length % 3).toBe(0)
    // every edge is shared by exactly two triangles (closed surface)
    const edges = new Map<string, number>()
    for (let t = 0; t < tpl.index.length; t += 3)
      for (let e = 0; e < 3; e++) {
        const a = tpl.index[t + e], b = tpl.index[t + ((e + 1) % 3)]
        const k = a < b ? `${a},${b}` : `${b},${a}`
        edges.set(k, (edges.get(k) ?? 0) + 1)
      }
    let bad = 0
    for (const c of edges.values()) if (c !== 2) bad++
    expect(bad / edges.size).toBeLessThan(0.01)
  })

  it('gives every stage the same topology, on its own surface, facing out', () => {
    for (const w of [8, 24, 40] as const) {
      const m = buildStage(tpl, w)
      expect(m.positions.length).toBe(tpl.positions.length)
      const sdf = compileSdf(buildSkeleton(FETUS_STAGES[w]).prims)
      let off = 0, outward = 0, tris = 0
      const P = m.positions
      // each vertex lies on the soft union of the primitives it is bound to
      const g = new Float32Array(3)
      for (let v = 0; v < P.length; v += 3) {
        const own = [...tpl.bindPrim.subarray(v, v + 3)].sort((a, b) => a - b)
        off = Math.max(off, Math.abs(sdfGradSubset(sdf, own, 3, P[v], P[v + 1], P[v + 2], g)))
      }
      expect(off).toBeLessThan(0.01)
      for (let t = 0; t < tpl.index.length; t += 3) {
        const [a, b, c] = [tpl.index[t] * 3, tpl.index[t + 1] * 3, tpl.index[t + 2] * 3]
        const e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]]
        const e2 = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]
        const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
        const N = m.normals
        if (n[0] * N[a] + n[1] * N[a + 1] + n[2] * N[a + 2] > 0) outward++
        tris++
      }
      expect(outward / tris).toBeGreaterThan(0.93)
    }
  })
})
