import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { line } from '../core/centerlines'
import type { Path3 } from '../core/paths'
import { pregnancyLayout } from '../pregnancy/layout'
import { BABY_PARTS } from '../shared/types'
import { LA, portalBranches, portalTrunk, RA } from '../systems/circulatory/routes'
import { flow, type FlowDef } from '../tours/flows'
import { AORTA_BRANCHES, ensureFlow, TO_UTERUS } from './flows'
import { FLOW, type BabyTarget } from './ids'

const v = (p: readonly number[]) => new THREE.Vector3(p[0], p[1], p[2])
const points = (p: Path3) => Array.from({ length: p.n }, (_, i) => p.point(i, new THREE.Vector3()))

/** every segment's next index exists, every start exists, and every point is finite */
function expectWellFormed(def: FlowDef) {
  expect(def.segs.length).toBeGreaterThan(0)
  for (const s of def.segs) {
    for (const n of s.next ?? []) expect(def.segs[n]).toBeDefined()
    for (const x of s.path.pts) expect(Number.isFinite(x)).toBe(true)
    expect(s.path.length).toBeGreaterThan(0)
  }
  for (const s of def.starts ?? []) expect(def.segs[s]).toBeDefined()
}

/** ends of the network: segments nothing continues from */
const deadEnds = (def: FlowDef) => def.segs.filter((s) => !s.next?.length)

/** share of the particles that pass through each segment, from the start segments (the network is a tree) */
function throughput(def: FlowDef) {
  const share = new Map<number, number>()
  const starts = def.starts ?? []
  const visit = (i: number, m: number) => {
    share.set(i, (share.get(i) ?? 0) + m)
    const next = def.segs[i].next ?? []
    const w = def.segs[i].weights ?? next.map(() => 1)
    const sum = w.reduce((a, b) => a + b, 0)
    next.forEach((n, k) => visit(n, (m * w[k]) / sum))
  }
  for (const s of starts) visit(s, 1 / starts.length)
  return share
}

describe('flow ids', () => {
  it('carry the integer week, and the target of the last leg', () => {
    expect(FLOW.uterine(24.4)).toBe('preg:uterine@w24')
    expect(FLOW.cord(7.6)).toBe('preg:cord@w8')
    expect(FLOW.baby(40, 'brain')).toBe('preg:baby@w40:brain')
  })

  it('are built on demand from the name alone, and only for names this module owns', () => {
    for (const n of [FLOW.uterine(17), FLOW.cord(17), FLOW.baby(17, 'bones'), FLOW.baby(17, 'body'), FLOW.lymph, FLOW.portal, FLOW.outflow]) {
      expect(ensureFlow(n)).toBe(true)
      expectWellFormed(flow(n))
    }
    for (const n of ['preg:baby@w20:toes', 'preg:uterus@w20', 'portal', 'nope']) expect(ensureFlow(n)).toBe(false)
  })
})

describe('the pregnancy route', () => {
  for (const w of [4, 8, 12, 24, 40])
    it(`connects heart to baby at week ${w}`, () => {
      const L = pregnancyLayout(w)
      ensureFlow(FLOW.uterine(w))
      ensureFlow(FLOW.cord(w))
      const uterine = flow(FLOW.uterine(w))
      expectWellFormed(uterine)
      // starts at the aortic root (left heart -> aorta)
      expect(uterine.segs[uterine.starts![0]].path.start.distanceTo(line('aortaToRightIliac').start)).toBeLessThan(1e-3)
      // both uterine arteries are on the route, and every delivering end lies on the placental bed
      for (const a of L.uterineArteries) expect(uterine.segs.some((s) => s.path === a)).toBe(true)
      // the uterine arteries are one branch among several: the gut and kidney branches turn off above,
      // and at each iliac at least half goes on down the leg, so most arterial blood never reaches the womb
      for (const b of AORTA_BRANCHES) expect(uterine.segs.some((s) => s.path === line(b.line) && !s.next?.length)).toBe(true)
      expect(TO_UTERUS).toBeLessThanOrEqual(0.5)
      const share = throughput(uterine)
      const toWomb = L.uterineArteries.reduce((a, p) => a + (share.get(uterine.segs.findIndex((s) => s.path === p)) ?? 0), 0)
      expect(toWomb).toBeLessThan(0.35)
      expect([...share.values()].every((m) => m <= 1 + 1e-9)).toBe(true)
      const spirals = deadEnds(uterine).filter((s) => s.path.end.distanceTo(v(L.placenta.center)) < L.placenta.radius * 1.2)
      expect(spirals.length).toBeGreaterThanOrEqual(8)

      // cord: from inside the placenta to the umbilicus
      const cord = flow(FLOW.cord(w))
      expectWellFormed(cord)
      for (const s of cord.starts!) expect(cord.segs[s].path.start.distanceTo(v(L.placenta.center))).toBeLessThan(L.placenta.radius * 1.2)
      expect(deadEnds(cord).map((s) => s.path.end.distanceTo(v(L.fetus.umbilicus)))).toEqual([expect.closeTo(0, 3)])

      // baby: from the umbilicus through the baby's heart to the part it builds (or to every part)
      const heart = v(L.fetus.parts.heart)
      for (const part of [...BABY_PARTS, 'body'] as BabyTarget[]) {
        ensureFlow(FLOW.baby(w, part))
        const baby = flow(FLOW.baby(w, part))
        expectWellFormed(baby)
        const trunk = baby.segs[baby.starts![0]]
        expect(trunk.path.start.distanceTo(v(L.fetus.umbilicus))).toBeLessThan(1e-3)
        expect(trunk.path.end.distanceTo(heart)).toBeLessThan(1e-3)
        const reached = baby.segs.map((s) => s.path.end)
        const targets = part === 'body' ? BABY_PARTS.map((p) => v(L.fetus.parts[p])) : [v(L.fetus.parts[part])]
        for (const t of targets) expect(reached.some((e) => e.distanceTo(t) < 1e-3) || t.distanceTo(heart) < L.fetus.length * 0.02).toBe(true)
        // nothing leaves the umbilicus except through the heart
        for (const s of baby.segs.filter((x) => x !== trunk)) expect(s.path.start.distanceTo(v(L.fetus.umbilicus))).toBeGreaterThan(1e-4)
      }
    })
})

describe("the mother's networks", () => {
  it('takes the lymph road up the thoracic duct into the heart, well clear of the portal vein and liver', () => {
    const lymph = flow(FLOW.lymph)
    expectWellFormed(lymph)
    expect(deadEnds(lymph)).toHaveLength(1)
    expect(deadEnds(lymph)[0].path.end.distanceTo(v(RA))).toBeLessThan(1e-3)
    const portal = [portalTrunk(), ...portalBranches()].flatMap(points)
    for (const s of lymph.segs)
      for (const p of points(s.path)) for (const q of portal) expect(p.distanceTo(q)).toBeGreaterThan(0.12)
  })

  it('sends portal blood through the liver, where a few particles stay and the rest go on to the heart', () => {
    const def = flow(FLOW.portal)
    // branch points where some branches end in the liver (the rest go on to the hepatic veins)
    const tips = def.segs.map((s, i) => ({ s, i })).filter(({ s }) => (s.next?.length ?? 0) > 1 && s.next!.some((n) => !def.segs[n].next?.length))
    expect(tips.length).toBeGreaterThan(0)
    for (const { s, i } of tips) {
      const w = def.route!(i, 0)!
      const kept = s.next!.reduce((a, n, k) => a + (def.segs[n].next?.length ? 0 : w[k]), 0)
      expect(kept).toBeCloseTo(0.12, 5)
      expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5)
    }
  })

  it("pumps blood from the left heart out through the aorta and its arch branches", () => {
    const out = flow(FLOW.outflow)
    expectWellFormed(out)
    // in through the pulmonary veins' last stretch to the left atrium, out to below the diaphragm and up the arch
    for (const s of out.starts!) expect(out.segs[s].path.end.distanceTo(v(LA))).toBeLessThan(1e-3)
    const ends = deadEnds(out)
    expect(ends).toHaveLength(5)
    for (const e of ends) expect(e.path.start.distanceTo(line('aortaToRightIliac').start)).toBeLessThan(1e-3)
    // most of it goes down the aorta
    const share = throughput(out)
    const down = out.segs.findIndex((s) => s === ends.find((e) => e.path.end.y < 0))
    expect(share.get(down)).toBeGreaterThan(0.7)
  })
})
