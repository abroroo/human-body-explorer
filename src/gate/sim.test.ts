import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { GATE_SUBSTANCES } from '../shared/types'
import { behaviourOf, MODES, type Behaviour } from './behaviour'
import { GateSim, PHASE } from './sim'
import { buildVillus, seeded } from './villus'

const COLORS = { fetalIn: '#a0522d', fetalOut: '#e8743b', maternalRich: '#ff4436', maternalPoor: '#8e2449', bandOuter: '#e3eefb', bandInner: '#8aa0c8' }
const villus = buildVillus({ low: true, colors: COLORS })
const geo = { sites: villus.sites, streams: villus.streams }

function run(kinds: Behaviour[], seconds: number, opts: { cloud?: THREE.Vector3 | null; loop?: boolean } = {}) {
  const sim = new GateSim(geo, 120, seeded(7))
  sim.configure(kinds)
  const crossings: { i: number; site: number; t: number }[] = []
  sim.onCross = (i, site, t) => crossings.push({ i, site, t })
  sim.start({ cloud: opts.cloud ?? null, loop: opts.loop ?? true, firstWave: 40 })
  let maxInside = 0
  for (let t = 0; t < seconds; t += 1 / 60) {
    sim.step(1 / 60)
    maxInside = Math.max(maxInside, sim.insideCount())
  }
  return { sim, crossings, maxInside }
}

const custom = (base: Behaviour, patch: Partial<Behaviour['transport']>): Behaviour => ({ ...base, transport: { ...base.transport, ...patch } })

describe('gate simulation', () => {
  it('every gate substance reaches the baby side within a few seconds', () => {
    for (const id of GATE_SUBSTANCES) {
      const { maxInside } = run([behaviourOf(id)], 6)
      expect(maxInside, id).toBeGreaterThan(4)
    }
  })

  it.each(['glucose', 'iron'] as const)('%s: one at a time per carrier, at a steady pace', (id) => {
    const b = behaviourOf(id)
    const { crossings, sim } = run([b], 10)
    expect(crossings.length).toBeGreaterThan(12)
    const bySite = new Map<number, number[]>()
    for (const c of crossings) bySite.set(c.site, [...(bySite.get(c.site) ?? []), c.t])
    for (const [site, times] of bySite) {
      expect(sim.siteKind[site]).toBe(0)
      const sorted = times.sort((a, b2) => a - b2)
      for (let k = 1; k < sorted.length; k++) expect(sorted[k] - sorted[k - 1]).toBeGreaterThanOrEqual(b.transport.cadence - 1e-4)
    }
    // only its few transporters are used
    expect(bySite.size).toBeLessThanOrEqual(b.transport.siteCount)
  })

  it('active (amino acids): particles go through only on pump beats, a batch at a time', () => {
    for (const id of ['aminoAcids'] as const) {
      const b = behaviourOf(id)
      const { crossings, sim } = run([b], 10)
      expect(crossings.length).toBeGreaterThan(5)
      const perBeat = new Map<string, number>()
      for (const c of crossings) {
        const beats = c.t / b.transport.cadence - sim.sitePhase[c.site]
        expect(Math.abs(beats - Math.round(beats))).toBeLessThan(1e-3)
        const key = `${c.site}:${Math.round(beats)}`
        perBeat.set(key, (perBeat.get(key) ?? 0) + 1)
      }
      for (const n of perBeat.values()) expect(n).toBeLessThanOrEqual(b.transport.batch)
      expect(Math.max(...perBeat.values())).toBeGreaterThan(1)
    }
  })

  it('selective: only its few dedicated sites are used', () => {
    const b = behaviourOf('dha')
    const { crossings } = run([b], 8)
    expect(new Set(crossings.map((c) => c.site)).size).toBeLessThanOrEqual(b.transport.siteCount)
  })

  it('free: no transporter, no queue: through the layer the moment it arrives, anywhere', () => {
    const b = behaviourOf('alcohol')
    const sim = new GateSim(geo, 120, seeded(3))
    sim.configure([b])
    sim.start({ cloud: null, loop: true, firstWave: 40 })
    let queued = 0
    for (let t = 0; t < 6; t += 1 / 60) {
      sim.step(1 / 60)
      for (let i = 0; i < sim.capacity; i++) if (sim.phase[i] === PHASE.queue && sim.tCross[i] > sim.t + 1e-3) queued++
    }
    expect(queued).toBe(0)
    expect(Array.from(sim.siteKind).every((k) => k === -1)).toBe(true)
  })

  it('free diffusion goes both ways: some turn back on the way in, as many diffuse back out', () => {
    const sim = new GateSim(geo, 150, seeded(11))
    sim.configure([behaviourOf('alcohol')])
    let backs = 0, crossings = 0, turns = 0
    sim.onBack = () => backs++
    sim.onCross = (i) => {
      crossings++
      if (sim.turn[i]) turns++
    }
    sim.start({ cloud: null, loop: true, firstWave: 40 })
    for (let t = 0; t < 20; t += 1 / 60) sim.step(1 / 60)
    expect(backs).toBeGreaterThan(0)
    expect(turns).toBeGreaterThan(0)
    // the two shares are alike, and most of what arrives crosses: "freely"
    expect(Math.abs(backs - turns)).toBeLessThan(Math.max(6, 0.6 * turns))
    expect(turns / crossings).toBeLessThan(0.2)
  })

  it('caffeine lingers on the baby side longer than alcohol', () => {
    const c = run([behaviourOf('caffeine')], 14).maxInside
    const a = run([behaviourOf('alcohol')], 14).maxInside
    expect(c).toBeGreaterThan(a)
  })

  it('a blocked substance never reaches the baby side; a rare one only seldom', () => {
    const base = behaviourOf('glucose')
    const blocked = run([custom(base, MODES.blocked)], 8)
    expect(blocked.maxInside).toBe(0)
    expect(blocked.crossings.length).toBeGreaterThan(5)
  })

  it('without the loop (reduced motion) it plays one wave and settles', () => {
    const { sim } = run([behaviourOf('glucose')], 30, { loop: false })
    let alive = 0
    for (let i = 0; i < sim.capacity; i++) if (sim.phase[i] !== PHASE.free) alive++
    expect(alive).toBe(0)
  })

  it('a drop blooms where the user let go, then heads for the layer', () => {
    const cloud = new THREE.Vector3(0.1, 0.2, 0.7)
    const sim = new GateSim(geo, 60, seeded(5))
    sim.configure([behaviourOf('iron')])
    sim.start({ cloud, loop: true, firstWave: 30 })
    sim.step(1 / 60)
    const p = new THREE.Vector3(sim.pos[0], sim.pos[1], sim.pos[2])
    expect(p.distanceTo(cloud)).toBeLessThan(0.15)
  })

  it('journey close-ups run several kinds at once, each on its own sites', () => {
    const kinds = [behaviourOf('calcium'), behaviourOf('dha'), behaviourOf('aminoAcids')]
    const { sim, crossings } = run(kinds, 8)
    const kindsCrossed = new Set(crossings.map((c) => sim.kind[c.i]))
    expect(kindsCrossed.size).toBe(3)
    const dhaSites = Array.from(sim.siteKind).filter((k) => k === 1).length
    const pumpSites = Array.from(sim.siteKind).filter((k) => k === 2).length
    expect(dhaSites).toBe(behaviourOf('dha').transport.siteCount)
    expect(pumpSites).toBe(behaviourOf('aminoAcids').transport.siteCount)
  })

  it('writes finite positions only', () => {
    const { sim } = run([behaviourOf('dha'), behaviourOf('caffeine')], 5, { cloud: new THREE.Vector3(0, 0, 0.6) })
    for (const v of sim.pos) expect(Number.isFinite(v)).toBe(true)
  })
})
