import { describe, expect, it } from 'vitest'
import { VILLUS_SHAPE, villusPoint, villusRadiusAt, villusVessels } from './Villus'

describe('gut villus exports', () => {
  it('are built once and shared', () => {
    expect(villusVessels()).toBe(villusVessels())
  })

  it('match the shape constants', () => {
    const { A, V, TOP, ARC_H, H, R } = VILLUS_SHAPE
    const v = villusVessels()
    expect(v.arcs).toHaveLength(ARC_H.length)
    expect(v.arteriole.end.distanceTo(villusPoint(0.17, A, TOP))).toBeLessThan(1e-5)
    expect(v.venule.start.distanceTo(villusPoint(0.17, V, TOP))).toBeLessThan(1e-5)
    expect(v.lacteal.end.distanceTo(villusPoint(0, 0, 0))).toBeLessThan(1e-5)
    expect(villusRadiusAt(H)).toBeCloseTo(0, 6)
    expect(villusRadiusAt(0.5)).toBeCloseTo(R, 2)
  })
})
