import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { use, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { registerOrganMeshes, unregisterOrganMeshes } from '../core/anatomy'
import { line } from '../core/centerlines'
import { fx } from '../core/fx'
import { addLumenParam, bakeWorldGeometry } from '../core/geometry'
import { loadModel } from '../core/model'
import { applyOpacity, createOrganMaterial, MAX_WAVES, type OrganMaterial } from '../core/materials'
import { useApp } from '../core/store'
import { PROCEDURAL } from '../systems/procedural'
import { ORGANS } from '../systems/registry'
import type { OrganDef } from '../systems/types'
import { activeStep } from '../tours'
import { organVisual } from './visual'


interface BuiltOrgan {
  def: OrganDef
  meshes: THREE.Mesh[]
  opacity: number
  highlight: number
  center: THREE.Vector3
}

function buildOrgans(nodes: Record<string, THREE.Object3D>): BuiltOrgan[] {
  const out: BuiltOrgan[] = []
  for (const def of ORGANS) {
    const meshes: THREE.Mesh[] = []
    for (const name of def.meshes ?? []) {
      const src = nodes[name] as THREE.Mesh | undefined
      if (!src?.isMesh) {
        console.warn('missing mesh', name)
        continue
      }
      const geo = bakeWorldGeometry(src)
      const lumen = def.lumen ? line(def.lumen) : null
      if (lumen) addLumenParam(geo, lumen)
      const mat = createOrganMaterial(def.meshColors?.[name] ?? def.color, { roughness: def.roughness, waves: !!lumen })
      const m = new THREE.Mesh(geo, mat)
      m.name = name
      meshes.push(m)
    }
    for (const part of PROCEDURAL[def.id]?.() ?? []) {
      const mat = createOrganMaterial(part.color, { roughness: part.roughness ?? def.roughness, waves: !!part.lumen })
      const m = new THREE.Mesh(part.geometry, mat)
      m.name = part.name ?? def.id
      meshes.push(m)
    }
    if (!meshes.length) continue
    for (const m of meshes) {
      m.userData.organId = def.id
      m.renderOrder = 1
    }
    const box = new THREE.Box3()
    for (const m of meshes) box.expandByObject(m)
    out.push({ def, meshes, opacity: def.opacity ?? 1, highlight: 0, center: box.getCenter(new THREE.Vector3()) })
  }
  return out
}

export function Organs() {
  const nodes = use(loadModel())
  const organs = useMemo(() => buildOrgans(nodes), [nodes])
  const bump = useApp((s) => s.bumpRegistry)
  const setReady = useApp((s) => s.setReady)

  useEffect(() => {
    for (const o of organs) registerOrganMeshes(o.def.id, o.meshes)
    bump()
    setReady()
    return () => {
      for (const o of organs) unregisterOrganMeshes(o.def.id, o.meshes)
    }
  }, [organs, bump, setReady])

  useFrame((state, dt) => {
    const s = useApp.getState()
    const step = activeStep()
    const t = state.clock.elapsedTime
    const k = 1 - Math.exp(-dt * 6)
    for (const o of organs) {
      const target = organVisual(o.def, s, step)
      o.opacity += ((target.visible ? target.opacity : 0) - o.opacity) * k
      o.highlight += (target.highlight - o.highlight) * k
      const visible = o.opacity > 0.012
      const wave = fx.waves[o.def.id]
      const tint = fx.tint[o.def.id]
      const pulse = fx.pulse[o.def.id] ?? 1
      for (const m of o.meshes) {
        m.visible = visible
        m.userData.pickable = target.pickable
        if (!visible) continue
        const mat = m.material as OrganMaterial
        applyOpacity(mat, Math.min(1, o.opacity))
        const u = mat.userData.uniforms
        u.uHighlight.value = o.highlight
        u.uTime.value = t
        u.uRim.value = mat.transparent ? 0.6 : 0.32
        if (wave) {
          const W = u.uWaveU.value, A = u.uWaveAmp.value
          for (let i = 0; i < MAX_WAVES; i++) {
            W.setComponent(i, i < wave.u.length ? wave.u[i] : -9)
            A.setComponent(i, i < wave.amp.length ? wave.amp[i] : 0)
          }
          u.uWaveWidth.value = wave.width ?? 0.03
        } else {
          u.uWaveAmp.value.set(0, 0, 0, 0)
        }
        if (tint) {
          u.uTint.value.set(tint.color)
          u.uTintMix.value = tint.mix
        } else u.uTintMix.value = 0
        if (pulse !== 1) {
          m.scale.setScalar(pulse)
          m.position.copy(o.center).multiplyScalar(1 - pulse)
        } else if (m.scale.x !== 1) {
          m.scale.setScalar(1)
          m.position.set(0, 0, 0)
        }
      }
    }
  })

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    const id = e.object.userData.organId as string | undefined
    if (!id || !e.object.userData.pickable) return
    e.stopPropagation()
    if (useApp.getState().hovered !== id) useApp.getState().setHovered(id)
    document.body.style.cursor = 'pointer'
  }
  const onOut = () => {
    useApp.getState().setHovered(null)
    document.body.style.cursor = ''
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    const id = e.object.userData.organId as string | undefined
    if (!id || !e.object.userData.pickable) return // let the ray continue to the next organ
    if (e.delta > 4) return // that was a drag (orbit), not a click
    // the selected organ wins over ghosted organs in front of it
    const sel = useApp.getState().selected
    if (sel && sel !== id && e.intersections.some((h) => h.object.userData.organId === sel)) return
    e.stopPropagation()
    useApp.getState().select(id)
  }

  return (
    <group onPointerOver={onOver} onPointerMove={onOver} onPointerOut={onOut} onClick={onClick}>
      {organs.flatMap((o) => o.meshes.map((m) => <primitive key={m.uuid} object={m} />))}
    </group>
  )
}

