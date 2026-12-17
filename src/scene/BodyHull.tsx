import { useFrame } from '@react-three/fiber'
import { use, useMemo } from 'react'
import * as THREE from 'three'
import { bakeWorldGeometry } from '../core/geometry'
import { createHullMaterial } from '../core/materials'
import { activeStep } from '../tours'
import { loadModel } from '../core/model'

/** Semi-transparent torso + head outline (derived from the BodyParts3D skin mesh). */
export function BodyHull() {
  const nodes = use(loadModel())
  const mesh = useMemo(() => {
    const src = nodes.body as THREE.Mesh
    const m = new THREE.Mesh(bakeWorldGeometry(src), createHullMaterial())
    m.renderOrder = 10 // after organs, so organs show through
    m.raycast = () => null // never intercept clicks
    return m
  }, [nodes])

  useFrame((_, dt) => {
    const step = activeStep()
    const target = step ? (step.micro ? 0 : step.body ?? 1) : 1
    const u = (mesh.material as THREE.ShaderMaterial).uniforms.uOpacity
    u.value += (target - u.value) * (1 - Math.exp(-dt * 5))
    mesh.visible = u.value > 0.01
  })

  return <primitive object={mesh} />
}
