import { useFrame } from '@react-three/fiber'
import { use, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { bakeWorldGeometry } from '../core/geometry'
import { loadModel } from '../core/model'
import { useApp } from '../core/store'
import { DURATION } from '../design/tokens'
import { bellyTarget, feminize, HULL_WEEKS, hullShape, womanOutline } from '../pregnancy/hull'
import { createPregnantHullMaterial } from '../pregnancy/hullMaterial'
import { live, syncLive } from '../pregnancy/live'
import { activeStep } from '../tours'
import { activePreset } from './visual'

interface HullTarget {
  pos: Float32Array
  nor: Float32Array
}

/**
 * Semi-transparent body outline (from the BodyParts3D skin mesh). Inside Nine reshapes it into a
 * woman's outline and grows the belly with the uterus: the shader blends the two week shapes
 * around the scene week (HULL_WEEKS), each computed on first use and kept (a memo of a pure
 * function of the week). While week content is paused it is a woman's outline with a flat belly;
 * in the legacy explorer the original outline. Opacity follows the tour step's `body`, else the
 * scene preset's (activePreset().body).
 */
export function BodyHull() {
  const nodes = use(loadModel())
  const hull = useMemo(() => {
    const src = nodes.body as THREE.Mesh
    const geo = bakeWorldGeometry(src)
    const nv = geo.attributes.position.count
    for (const k of ['aPosA', 'aNorA', 'aPosB', 'aNorB']) geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(nv * 3), 3))
    const mat = createPregnantHullMaterial(live.fieldUniforms)
    const mesh = new THREE.Mesh(geo, mat)
    mesh.renderOrder = 10 // after organs and the uterus, so they show through
    mesh.raycast = () => null // never intercept clicks
    mesh.frustumCulled = false
    const fem = feminize(geo.attributes.position.array as Float32Array)
    // normals are recomputed on a scratch geometry sharing the index
    const scratch = new THREE.BufferGeometry()
    scratch.setIndex(geo.index)
    const targets = new Map<number, HullTarget>()
    const target = (i: number): HullTarget => {
      let t = targets.get(i)
      if (!t) {
        // i = -1: the non-pregnant woman's outline (week content paused)
        const pos = i < 0 ? womanOutline(fem) : bellyTarget(fem, HULL_WEEKS[i], new Float32Array(fem.length))
        scratch.setAttribute('position', new THREE.BufferAttribute(pos, 3))
        scratch.deleteAttribute('normal')
        scratch.computeVertexNormals()
        t = { pos, nor: scratch.attributes.normal.array as Float32Array }
        targets.set(i, t)
      }
      return t
    }
    return { mesh, mat, geo, target, shown: [-1, -1] }
  }, [nodes])

  useEffect(() => () => {
    hull.geo.dispose()
    hull.mat.dispose()
  }, [hull])

  useFrame((_, dt) => {
    syncLive()
    const { mesh, mat, geo, target, shown } = hull
    const u = mat.uniforms
    // quality 'low': no form shading (cheaper fragments)
    const detailed = useApp.getState().quality !== 'low'
    if (detailed !== ('DETAILED' in mat.defines)) {
      if (detailed) mat.defines.DETAILED = ''
      else delete mat.defines.DETAILED
      mat.needsUpdate = true
    }
    // which outline: the explorer's original, a woman's with a flat belly (paused), or the week's
    const shape = hullShape(!live.drawn, live.active ? 'pregnancy' : 'body', live.week)
    let i = -1, j = -1, t = 0
    if (shape.kind === 'pregnant') {
      // the two week shapes around the scene week
      const W = HULL_WEEKS
      i = W.length - 2
      for (let k = 0; k < W.length - 1; k++)
        if (shape.week <= W[k + 1]) {
          i = k
          break
        }
      j = i + 1
      t = Math.min(1, Math.max(0, (shape.week - W[i]) / (W[j] - W[i])))
    }
    if (shape.kind !== 'legacy' && (shown[0] !== i || shown[1] !== j)) {
      const a = target(i), b = target(j)
      ;(geo.attributes.aPosA.array as Float32Array).set(a.pos)
      ;(geo.attributes.aNorA.array as Float32Array).set(a.nor)
      ;(geo.attributes.aPosB.array as Float32Array).set(b.pos)
      ;(geo.attributes.aNorB.array as Float32Array).set(b.nor)
      for (const k of ['aPosA', 'aNorA', 'aPosB', 'aNorB']) geo.attributes[k].needsUpdate = true
      shown[0] = i
      shown[1] = j
    }
    u.uMix.value = t
    const kk = 1 - Math.exp(-dt / (DURATION.gentle / 3))
    u.uPreg.value += ((shape.kind === 'legacy' ? 0 : 1) - u.uPreg.value) * kk
    u.uGlow.value = shape.kind === 'pregnant' ? 0.35 + 0.35 * Math.min(1, Math.max(0, (shape.week - 12) / 20)) : 0
    // opacity: the tour step's body, else the scene preset's
    const step = activeStep()
    const preset = step ? null : activePreset(useApp.getState())
    const goal = step ? (step.micro ? 0 : step.body ?? 1) : preset?.body ?? 1
    u.uOpacity.value += (goal - u.uOpacity.value) * (1 - Math.exp(-dt * 5))
    mesh.visible = u.uOpacity.value > 0.01
  })

  return <primitive object={hull.mesh} />
}
