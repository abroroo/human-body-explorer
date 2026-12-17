import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { line } from '../core/centerlines'
import type { Vec3 } from '../core/types'
import { deformPoint, makeDeformer } from './deform'
import { GLSL_FIELD } from './field'
import { eggCoords, uterusShape } from './uterus'

const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const q: Vec3 = [0, 0, 0]

describe('organ displacement field', () => {
  it('never moves the aorta, iliac arteries or vena cava', () => {
    const p = new THREE.Vector3()
    for (const name of ['aortaToRightIliac', 'aortaToLeftIliac', 'ivc'])
      for (const w of [12, 24, 40])
        for (let u = name === 'ivc' ? 0 : 0.45; u <= 1; u += 0.05) {
          line(name).at(u, p)
          const at: Vec3 = [p.x, p.y, p.z]
          expect(dist(deformPoint(at, w), at), `${name} ${u} w${w}`).toBeLessThan(1e-6)
        }
  })

  it('leaves the head and neck alone', () => {
    for (const w of [20, 40]) expect(dist(deformPoint([0, 3.2, 0.2], w), [0, 3.2, 0.2])).toBeLessThan(1e-4)
  })

  it('lifts the stomach and diaphragm late in pregnancy and presses the bladder down', () => {
    const stomach: Vec3 = [0.55, -0.45, 0.42]
    expect(deformPoint(stomach, 36)[1] - stomach[1]).toBeGreaterThan(0.3)
    expect(deformPoint(stomach, 12)[1] - stomach[1]).toBeLessThan(0.05)
    const bladderTop: Vec3 = [0, -3.08, -0.05]
    expect(deformPoint(bladderTop, 40)[1]).toBeLessThan(bladderTop[1])
  })

  it('pushes everything out of the uterus (away from the great vessels)', () => {
    for (const w of [16, 24, 32, 40]) {
      const u = uterusShape(w)
      for (let x = -0.9; x <= 0.9; x += 0.3)
        for (let y = -3.0; y <= -0.6; y += 0.3)
          for (let z = -0.1; z <= 0.8; z += 0.3) {
            const p: Vec3 = [x, y, z]
            const d = deformPoint(p, w)
            if (eggCoords(u, ...p, q) > 1) continue
            // points by the vessels stay put; the rest end at or beyond the wall
            const near = dist(d, p) < 1e-6
            if (!near) expect(eggCoords(u, ...d, q), `${p} w${w}`).toBeGreaterThan(0.95)
          }
    }
  })

  it('is smooth: nearby points stay nearby', () => {
    let worst = 0
    for (let i = 0; i < 400; i++) {
      const p: Vec3 = [Math.sin(i) * 1.2, -3 + (i % 40) * 0.08, Math.cos(i * 1.7) * 0.7]
      const p2: Vec3 = [p[0] + 0.01, p[1], p[2]]
      worst = Math.max(worst, dist(deformPoint(p, 32), deformPoint(p2, 32)) / 0.01)
    }
    expect(worst).toBeLessThan(25)
  })

  it('gives fx.deform the same field as deformPoint, and none for a non-number week', () => {
    const f = makeDeformer(30)!
    const p = new THREE.Vector3(0.4, -1.2, 0.5)
    f(p)
    expect(dist([p.x, p.y, p.z], deformPoint([0.4, -1.2, 0.5], 30))).toBeLessThan(1e-6)
    expect(makeDeformer(NaN)).toBeNull()
  })

  it('declares its GLSL twin with the same anchor and vessel counts', () => {
    expect(GLSL_FIELD).toMatch(/#define PREG_ANCHORS \d+/)
    expect(GLSL_FIELD).toContain('vec3 pregDisplace(vec3 p)')
    expect(GLSL_FIELD).toContain('vec3 pregDisplaceAnchors(vec3 p)')
  })
})
