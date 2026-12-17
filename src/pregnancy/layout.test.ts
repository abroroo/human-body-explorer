import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { line } from '../core/centerlines'
import type { Vec3 } from '../core/types'
import { BABY_PARTS, KEY_WEEKS } from '../shared/types'
import { compileSdf, sdfValue } from './fetus/sdf'
import { fetusBounds, pregnancyLayout, skeletalAnchors } from './layout'
import { fetusPose, HEAD_DOWN_WEEK, stageSkeleton } from './pose'
import { eggCoords, uterusShape } from './uterus'

const WEEKS = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40]
const v = (p: Vec3) => new THREE.Vector3(...p)
const q: Vec3 = [0, 0, 0]

describe('pregnancy layout', () => {
  it('grows the uterus steadily and puts the fundus near the usual landmarks', () => {
    let prev = 0
    for (const w of WEEKS.filter((x) => x <= 36)) {
      const size = pregnancyLayout(w).uterus.radii.reduce((a, b) => a + b)
      expect(size).toBeGreaterThanOrEqual(prev)
      prev = size
    }
    // symphysis ~ -3.15, navel ~ -1.72, xiphoid ~ -0.05 (this model, docs/decisions/B.md)
    expect(pregnancyLayout(12).uterus.fundus[1]).toBeLessThan(-2.5)
    expect(pregnancyLayout(20).uterus.fundus[1]).toBeCloseTo(-1.72, 1)
    expect(pregnancyLayout(36).uterus.fundus[1]).toBeGreaterThan(-0.3)
    // the baby drops a little before birth
    expect(pregnancyLayout(40).uterus.fundus[1]).toBeLessThan(pregnancyLayout(36).uterus.fundus[1])
  })

  it('keeps the uterus in front of the aorta and vena cava', () => {
    const aorta = line('aortaToRightIliac')
    const p = new THREE.Vector3()
    for (const w of WEEKS) {
      const u = uterusShape(w)
      for (let i = 0.45; i <= 0.9; i += 0.05) {
        aorta.at(i, p)
        expect(eggCoords(u, p.x, p.y, p.z, q)).toBeGreaterThan(1)
      }
    }
  })

  it('keeps the baby, its parts and the umbilicus inside the uterus', () => {
    for (const w of WEEKS) {
      const L = pregnancyLayout(w)
      const u = uterusShape(w)
      for (const part of BABY_PARTS) expect(eggCoords(u, ...L.fetus.parts[part], q), `${w} ${part}`).toBeLessThan(1)
      expect(eggCoords(u, ...L.fetus.umbilicus, q)).toBeLessThan(1)
      expect(eggCoords(u, ...L.fetus.center, q)).toBeLessThan(0.6)
    }
  })

  it('puts each baby part inside the baby at every key week', () => {
    for (const w of KEY_WEEKS) {
      const sk = stageSkeleton(w)
      const sdf = compileSdf(sk.prims)
      for (const part of BABY_PARTS) expect(sdfValue(sdf, ...sk.parts[part]), `${w} ${part}`).toBeLessThan(0.005)
    }
  })

  it('sizes the baby from the content and keeps it growing', () => {
    let prev = 0
    for (const w of WEEKS) {
      const len = pregnancyLayout(w).fetus.length
      expect(len).toBeGreaterThan(prev)
      prev = len
    }
    // week 8: NHS ~1.6 cm crown-rump; drawn at that size
    expect(pregnancyLayout(8).fetus.length).toBeCloseTo(0.16, 2)
  })

  it('turns head down by the week the content gives', () => {
    // the y component of the baby's +Y (toward its head) in the mother's frame
    const down = (w: number) => {
      const [x, , z] = fetusPose(w).quat
      return 1 - 2 * (x * x + z * z)
    }
    expect(down(20)).toBeGreaterThan(0.5)
    expect(down(HEAD_DOWN_WEEK)).toBeLessThan(-0.5)
    expect(down(40)).toBeLessThan(-0.5)
  })

  it('sits the placenta on the inner wall and starts the cord on it', () => {
    for (const w of [8, 16, 24, 32, 40]) {
      const L = pregnancyLayout(w)
      const u = uterusShape(w)
      const s = eggCoords(u, ...L.placenta.center, q)
      expect(s).toBeLessThan(1)
      expect(s).toBeGreaterThan(0.6)
      // the normal points into the cavity
      const c = v(L.uterus.center).sub(v(L.placenta.center)).normalize()
      expect(c.dot(v(L.placenta.normal))).toBeGreaterThan(0.3)
      expect(L.cord.start.distanceTo(v(L.placenta.center))).toBeLessThan(L.placenta.radius)
      expect(L.cord.end.distanceTo(v(L.fetus.umbilicus))).toBeLessThan(1e-3)
    }
  })

  it('keeps cord and artery lumens wide enough for particles', () => {
    for (const w of WEEKS) {
      const L = pregnancyLayout(w)
      expect(Math.min(...L.cord.rad)).toBeGreaterThanOrEqual(0.008)
      for (const a of L.uterineArteries) expect(Math.min(...a.rad)).toBeGreaterThanOrEqual(0.008)
    }
  })

  it('runs each uterine artery from its iliac to the placental bed, outside the cavity until the end', () => {
    for (const w of [8, 20, 32, 40]) {
      const L = pregnancyLayout(w)
      const u = uterusShape(w)
      L.uterineArteries.forEach((a, i) => {
        const o = L.uterineArteryOrigins[i]
        expect(a.start.distanceTo(line(o.line).at(o.u, new THREE.Vector3()))).toBeLessThan(1e-3)
        const p = new THREE.Vector3()
        for (let t = 0; t < 0.85; t += 0.05) {
          a.at(t, p)
          expect(eggCoords(u, p.x, p.y, p.z, q), `${w} artery ${i} at ${t}`).toBeGreaterThan(0.97)
        }
      })
    }
  })

  it('gives diaphragm, spine and pelvis points, the diaphragm rising with the weeks', () => {
    const a = skeletalAnchors(8), b = skeletalAnchors(36)
    expect(b.diaphragmTop[1] - a.diaphragmTop[1]).toBeGreaterThan(0.25)
    expect(b.spine).toEqual(a.spine)
    expect(b.pelvis).toEqual(a.pelvis)
  })

  it('gives a framing sphere that holds every part of the baby at every week', () => {
    for (const w of WEEKS) {
      const b = fetusBounds(w)
      const L = pregnancyLayout(w)
      expect(b.center).toEqual(L.fetus.center)
      for (const part of BABY_PARTS) expect(v(L.fetus.parts[part]).distanceTo(v(b.center)), `${w} ${part}`).toBeLessThan(b.radius)
      expect(v(L.fetus.umbilicus).distanceTo(v(b.center))).toBeLessThan(b.radius)
      expect(Math.hypot(...b.face)).toBeCloseTo(1, 5)
    }
  })
})
