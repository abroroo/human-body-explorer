import * as THREE from 'three'
import { afterEach, describe, expect, it } from 'vitest'
import { fx } from '../core/fx'
import { useApp } from '../core/store'
import { partVisual } from '../scene/visual'
import { useProfile } from '../shared/profile'
import { PREGNANCY_ONLY_PART_IDS, PREGNANCY_PART_IDS } from '../shared/types'
import { feminize, hullShape, womanOutline } from './hull'
import { live, syncLive } from './live'
import { createOrganMotion, updateOrganMotion } from './organs'

/** a crude torso, enough to compare outlines */
function torso(): Float32Array {
  const pts: number[] = []
  for (let y = -3.8; y <= 2.2; y += 0.1) for (let a = 0; a < Math.PI * 2; a += Math.PI / 24) pts.push(Math.sin(a) * 1.5, y, Math.cos(a) * 1.1 - 0.1)
  return Float32Array.from(pts)
}

describe('body mode (week content paused)', () => {
  afterEach(() => {
    useProfile.setState({ paused: false })
    useApp.getState().setScrubWeek(null)
    syncLive()
  })

  it('turns the pregnancy field off: no deformer, organs back at rest', () => {
    useApp.getState().setScrubWeek(36)
    syncLive()
    expect(live.active).toBe(true)
    expect(fx.deform).not.toBeNull()
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.2), new THREE.MeshStandardMaterial())
    const stomach = createOrganMotion('stomach', [mesh], new THREE.Vector3(0.55, -0.45, 0.42))
    updateOrganMotion(stomach)
    expect(stomach.offset.length()).toBeGreaterThan(0.1)

    useProfile.setState({ paused: true })
    syncLive()
    expect(live.active).toBe(false)
    expect(live.drawn).toBe(true)
    expect(fx.deform).toBeNull()
    updateOrganMotion(stomach)
    expect(stomach.offset.length()).toBe(0)
    expect(stomach.uniforms.uPregOn.value).toBe(0)
  })

  it('shows none of the pregnancy itself, but keeps diaphragm, spine and pelvis', () => {
    useProfile.setState({ paused: true })
    const s = useApp.getState()
    for (const id of PREGNANCY_PART_IDS) {
      const v = partVisual(id, 1, s, null)
      expect(v.visible, id).toBe(!(PREGNANCY_ONLY_PART_IDS as readonly string[]).includes(id))
    }
  })

  it('draws a woman with a flat belly: the outline below the chest is the reshaped one, untouched', () => {
    expect(hullShape(false, 'body', 30)).toEqual({ kind: 'woman' })
    expect(hullShape(false, 'pregnancy', 30)).toEqual({ kind: 'pregnant', week: 30 })
    expect(hullShape(true, 'pregnancy', 30)).toEqual({ kind: 'legacy' })
    const fem = feminize(torso())
    const flat = womanOutline(fem)
    for (let i = 0; i < fem.length; i += 3) if (fem[i + 1] < -0.6) expect(flat[i + 2]).toBeCloseTo(fem[i + 2], 3)
  })
})
