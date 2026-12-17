import { describe, expect, it } from 'vitest'
import { GATE_MECHANISM, SUBSTANCE_INFO } from '../shared/substances'
import { GATE_SUBSTANCES, SUBSTANCE_IDS, type GateMechanism } from '../shared/types'
import { behaviourOf, GATE_TUNING, isGateSubstance, LEVEL_SPAN, levelAt, MODES, NEUTRAL } from './behaviour'

const last = (keys: readonly number[]) => keys[keys.length - 1]
const MECHANISMS: GateMechanism[] = ['facilitated', 'active', 'selective', 'diffusion', 'free', 'late', 'blocked', 'rare']

describe('substance behaviour table', () => {
  it('covers exactly the six gate substances', () => {
    expect([...GATE_SUBSTANCES].sort()).toEqual(['alcohol', 'aminoAcids', 'caffeine', 'dha', 'glucose', 'iron'])
    expect(Object.keys(GATE_TUNING).sort()).toEqual([...GATE_SUBSTANCES].sort())
  })

  it('maps every gate substance to its shared mechanism and a transport mode', () => {
    for (const id of GATE_SUBSTANCES) {
      const b = behaviourOf(id)
      expect(b.mechanism).toBe(GATE_MECHANISM[id])
      expect(MECHANISMS).toContain(b.mechanism)
      expect(b.color).toBe(SUBSTANCE_INFO[id].color)
    }
  })

  it("keeps each mechanism's picture, except where the content is narrower (iron, carriers only)", () => {
    for (const id of GATE_SUBSTANCES) {
      const b = behaviourOf(id)
      const mode = MODES[b.mechanism!]
      const same = b.transport.sites === mode.sites && b.transport.passage === mode.passage && b.transport.approach === mode.approach
      expect(same, id).toBe(id !== 'iron')
    }
  })

  it('has parameters for every mechanism of the contract, so a new substance is data only', () => {
    expect(Object.keys(MODES).sort()).toEqual([...MECHANISMS].sort())
    for (const m of MECHANISMS) {
      const t = MODES[m]
      expect(t.siteCount === 0).toBe(t.sites === 'anywhere')
      expect(t.crossTime).toBeGreaterThan(0)
      expect(t.supply).toBeGreaterThan(0)
      expect(t.getsThrough).toBeGreaterThanOrEqual(0)
      expect(t.getsThrough).toBeLessThanOrEqual(1)
      if (t.sites !== 'anywhere') expect(t.cadence).toBeGreaterThan(0)
    }
  })

  it('all six cross (every row of the MVP table says yes)', () => {
    for (const id of GATE_SUBSTANCES) expect(behaviourOf(id).transport.getsThrough).toBe(1)
  })

  it('only two-way diffusion sends particles back from the baby side, in the same share it turns them back', () => {
    for (const m of MECHANISMS) {
      const t = MODES[m]
      if (t.passage === 'wander') expect(t.backflow).toBe(t.turnBack)
      else expect(t.backflow).toBe(0)
    }
  })

  describe('matches the spec table row by row', () => {
    it('glucose: a steady stream carried by transporters', () => {
      const t = behaviourOf('glucose').transport
      expect(t.sites).toBe('transporters')
      expect(t.passage).toBe('carried')
      expect(t.batch).toBe(1)
      expect(t.wander).toBe(0)
      expect(t.levels).toBeUndefined()
    })

    it('amino acids: pumped across in batches', () => {
      const t = behaviourOf('aminoAcids').transport
      expect(t.sites).toBe('pumps')
      expect(t.passage).toBe('pumped')
      expect(t.batch).toBeGreaterThan(1)
    })

    it("amino acids: the baby's level ends higher than the mother's", () => {
      const t = behaviourOf('aminoAcids').transport
      expect(last(t.levels!.baby)).toBeGreaterThan(last(t.levels!.mother))
    })

    it('iron: passed across by its carriers one at a time, with no pump, level picture or pile-up', () => {
      const t = behaviourOf('iron').transport
      expect(t.sites).toBe('transporters')
      expect(t.passage).toBe('carried')
      expect(t.batch).toBe(1)
      expect(t.levels).toBeUndefined()
      expect(t.fetalPace).toBe(1)
      expect(t.fetalStay).toBe(0)
      // fewer, heavier and slower than glucose's steady stream
      const g = behaviourOf('glucose').transport
      expect(t.siteCount).toBeLessThan(g.siteCount)
      expect(t.size).toBeGreaterThan(g.size)
      expect(t.cadence).toBeGreaterThan(g.cadence)
    })

    it('DHA: picked out by a few dedicated transporters', () => {
      const t = behaviourOf('dha').transport
      expect(t.sites).toBe('dedicated')
      expect(t.approach).toBe('pluck')
      expect(t.siteCount).toBeLessThan(MODES.facilitated.siteCount)
      expect(t.levels).toBeUndefined()
    })

    it('caffeine and alcohol: cross freely anywhere, both ways alike, the baby climbing close to the mother', () => {
      for (const id of ['caffeine', 'alcohol'] as const) {
        const t = behaviourOf(id).transport
        expect(t.sites).toBe('anywhere')
        expect(t.passage).toBe('wander')
        expect(t.wander).toBeGreaterThan(0)
        // as many go back from the baby's side as turn back on the mother's: never "filtered out"
        expect(t.backflow).toBe(t.turnBack)
        expect(t.turnBack).toBeLessThanOrEqual(0.12)
        const m = last(t.levels!.mother), b = last(t.levels!.baby)
        expect(b).toBeLessThanOrEqual(m)
        expect(m - b).toBeLessThan(0.15)
      }
    })

    it('caffeine lingers on the baby side; alcohol is carried on', () => {
      const c = behaviourOf('caffeine').transport, a = behaviourOf('alcohol').transport
      expect(c.fetalStay).toBeGreaterThan(0)
      expect(c.fetalPace).toBeLessThan(a.fetalPace)
      expect(a.fetalStay).toBe(0)
    })

    it('levels appear only where the table speaks about levels', () => {
      const withLevels = GATE_SUBSTANCES.filter((id) => behaviourOf(id).transport.levels)
      expect(withLevels.sort()).toEqual(['alcohol', 'aminoAcids', 'caffeine'])
    })
  })

  it('draws substances outside the gate neutrally, with no mechanism claimed', () => {
    for (const id of SUBSTANCE_IDS.filter((s) => !isGateSubstance(s))) {
      const b = behaviourOf(id)
      expect(b.mechanism).toBeNull()
      expect(b.transport).toBe(NEUTRAL)
      expect(b.color).toBe(SUBSTANCE_INFO[id].color)
    }
    expect(NEUTRAL.sites).toBe('anywhere')
    expect(NEUTRAL.levels).toBeUndefined()
    expect(NEUTRAL.wander).toBe(0)
  })

  it('is pure: the same substance gives the same object', () => {
    expect(behaviourOf('iron')).toBe(behaviourOf('iron'))
  })
})

describe('levelAt', () => {
  const keys = [0, 0.5, 1]
  it('starts at the first key and holds the last one', () => {
    expect(levelAt(keys, 0)).toBe(0)
    expect(levelAt(keys, -1)).toBe(0)
    expect(levelAt(keys, LEVEL_SPAN)).toBe(1)
    expect(levelAt(keys, LEVEL_SPAN * 3)).toBe(1)
  })
  it('passes through the middle key and is monotonic between rising keys', () => {
    expect(levelAt(keys, LEVEL_SPAN / 2)).toBeCloseTo(0.5)
    let prev = -1
    for (let t = 0; t <= LEVEL_SPAN; t += 0.25) {
      const v = levelAt(keys, t)
      expect(v).toBeGreaterThanOrEqual(prev)
      prev = v
    }
  })
  it('handles degenerate lists', () => {
    expect(levelAt([], 3)).toBe(0)
    expect(levelAt([0.4], 3)).toBe(0.4)
  })
})
