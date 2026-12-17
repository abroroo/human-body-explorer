import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { buildVillus, clampToMaternal, cutAt, faceNormal, heightsByArcLength, profileAt, VILLUS } from './villus'

const COLORS = { fetalIn: '#a0522d', fetalOut: '#e8743b', maternalRich: '#ff4436', maternalPoor: '#8e2449', bandOuter: '#e3eefb', bandInner: '#8aa0c8' }
const villus = buildVillus({ low: true, colors: COLORS })

describe('villus geometry', () => {
  it('has crossing sites on both cut faces, each with a way to the baby', () => {
    expect(villus.sites.some((s) => s.side < 0)).toBe(true)
    expect(villus.sites.some((s) => s.side > 0)).toBe(true)
    for (const s of villus.sites) {
      // the outside point is further from the axis than the inside one: across the layer
      expect(Math.hypot(s.out.x, s.out.z)).toBeGreaterThan(Math.hypot(s.inn.x, s.inn.z) - 1e-3)
      expect(s.inside.length).toBeGreaterThan(0.2)
      expect(s.inside.start.distanceTo(s.inn)).toBeLessThan(1e-3)
      // the way out ends low, where the baby's blood leaves the villus
      expect(s.inside.end.y).toBeLessThan(0)
    }
  })

  it('is deterministic', () => {
    const again = buildVillus({ low: true, colors: COLORS })
    expect(again.sites.map((s) => s.out.toArray())).toEqual(villus.sites.map((s) => s.out.toArray()))
  })

  it('stands about 1.6 tall around its centre, so it frames like the gut villus', () => {
    const box = new THREE.Box3().setFromBufferAttribute(villus.outer.attributes.position as THREE.BufferAttribute)
    expect(box.max.y).toBeCloseTo(VILLUS.H - VILLUS.CENTER, 1)
    expect(VILLUS.H).toBeCloseTo(1.6)
  })

  it("keeps the mother's and the baby's blood apart: maternal streams outside, fetal vessels inside", () => {
    const p = new THREE.Vector3()
    for (const seg of villus.maternalFlow)
      for (let u = 0; u <= 1; u += 0.05) {
        seg.path.at(u, p)
        const h = p.y + VILLUS.CENTER
        if (h > VILLUS.H || h < 0) continue
        expect(Math.hypot(p.x, p.z)).toBeGreaterThan(profileAt(villus.profile, h).r)
      }
    for (const seg of villus.fetalFlow)
      for (let u = 0; u <= 1; u += 0.05) {
        seg.path.at(u, p)
        const h = p.y + VILLUS.CENTER
        expect(Math.hypot(p.x, p.z)).toBeLessThan(profileAt(villus.profile, Math.min(h, VILLUS.H)).r - VILLUS.T + 1e-3)
      }
  })

  it('spreads crossing sites evenly along the outline', () => {
    const hs = heightsByArcLength(villus.profile, 0.2, 1.5, 8)
    expect(hs).toHaveLength(8)
    for (let i = 1; i < hs.length; i++) expect(hs[i]).toBeGreaterThan(hs[i - 1])
  })

  it("pushes a drop point out of the villus into the mother's blood", () => {
    const p = clampToMaternal(villus.profile, new THREE.Vector3(0.05, 0, 0.02))
    expect(Math.hypot(p.x, p.z)).toBeGreaterThan(profileAt(villus.profile, p.y + VILLUS.CENTER).r)
  })

  it('closes the cut to a half section at the tip, so the two cut faces meet flat, with no crease', () => {
    expect(cutAt(0.5)).toBeCloseTo(VILLUS.CUT)
    const tip = cutAt(VILLUS.H - 0.02)
    expect(tip).toBeCloseTo(Math.PI / 2, 2)
    const right = faceNormal(tip, new THREE.Vector3())
    const left = faceNormal(Math.PI * 2 - tip, new THREE.Vector3())
    expect(right.distanceTo(left)).toBeLessThan(1e-3)
  })
})
