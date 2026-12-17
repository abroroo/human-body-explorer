import { describe, expect, it } from 'vitest'
import { villusVessels } from '../micro/Villus'
import { villusRoads } from './JourneyVillus'

describe("the journey's roads through the gut villus", () => {
  const { venule, arcs, lacteal } = villusVessels()
  const roads = villusRoads()

  it("runs on the villus scene's own vessels", () => {
    // blood: every road ends at the bottom of the venule the scene draws, after one of its arcs
    const blood = roads.portal
    const ends = blood.segs.filter((s) => !s.next?.length)
    expect(ends.length).toBe(arcs.length)
    for (const e of ends) expect(e.path.end.distanceTo(venule.end)).toBeLessThan(1e-4)
    const onArcs = blood.segs.filter((_, i) => blood.role[i] === 3 && blood.segs[i].next?.length)
    for (const s of onArcs) expect(arcs.some((a) => a.end.distanceTo(s.path.end) < 1e-4)).toBe(true)
    // lymph: every road ends at the bottom of the lacteal
    const lymphEnds = roads.lymph.segs.filter((s) => !s.next?.length)
    expect(lymphEnds.length).toBe(roads.lymph.starts.length)
    for (const e of lymphEnds) expect(e.path.end.distanceTo(lacteal.end)).toBeLessThan(1e-4)
  })

  it('crosses the cell layer once, from the lumen into the villus', () => {
    for (const road of [roads.portal, roads.lymph])
      for (const start of road.starts) {
        const approach = road.segs[start]
        const through = road.segs[approach.next![0]]
        expect(road.role[start]).toBe(0)
        expect(road.role[approach.next![0]]).toBe(1)
        expect(through.path.start.distanceTo(approach.path.end)).toBeLessThan(1e-6)
      }
  })
})
