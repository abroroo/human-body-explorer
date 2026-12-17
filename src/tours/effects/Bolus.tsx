import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { fx } from '../../core/fx'
import type { Route } from '../../core/paths'
import { foodRoute } from '../../systems/digestive/routes'
import type { EffectSpec } from '../types'
import type { EffectProps } from './index'

export interface BolusSpec extends EffectSpec {
  type: 'bolus'
  from: string | number
  to: string | number
  /** move only during this part of the step (fractions), default [0.08, 0.92] */
  hold?: [number, number]
  /** radius in scene units (default: fits the lumen) */
  size?: number
  color?: [string, string]
  /** churning amplitude (fraction of the current segment) */
  churn?: number
  /** peristaltic squeeze amplitude behind the bolus (scene units), 0 = none */
  squeeze?: number
  /** grow from a crumb into a ball over the first half (chewing) */
  grow?: boolean
  route?: 'food'
}

export const smooth = (x: number) => x * x * (3 - 2 * x)

export function routeFor(_name?: string): Route {
  return foodRoute()
}

/** Squishy, slightly lumpy ball of food that travels along the food route. */
export function Bolus({ spec }: EffectProps<BolusSpec>) {
  const route = routeFor(spec.route)
  const mesh = useRef<THREE.Mesh>(null)
  const ua = route.u(spec.from)
  const ub = route.u(spec.to)
  const [h0, h1] = spec.hold ?? [0.08, 0.92]

  const mat = useMemo(() => {
    const uniforms = { uTime: { value: 0 }, uColor: { value: new THREE.Color() }, uWobble: { value: 1 } }
    const m = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 })
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uWobble;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float n = sin(position.x * 9.0 + uTime * 2.1) * sin(position.y * 8.0 - uTime * 1.7) * sin(position.z * 7.0 + uTime * 1.3);
          float lump = sin(position.x * 23.0) * sin(position.y * 19.0) * sin(position.z * 21.0);
          transformed *= 1.0 + n * 0.12 * uWobble + lump * 0.05;`,
        )
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uColor;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = uColor;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uColor * 0.28;')
    }
    m.userData.uniforms = uniforms
    return m
  }, [])

  const c0 = useMemo(() => new THREE.Color(spec.color?.[0] ?? '#c98d54'), [spec.color])
  const c1 = useMemo(() => new THREE.Color(spec.color?.[1] ?? spec.color?.[0] ?? '#c98d54'), [spec.color])
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), t: new THREE.Vector3(), q: new THREE.Quaternion(), z: new THREE.Vector3(0, 0, 1) }), [])

  useEffect(() => () => {
    for (const s of route.segments) delete fx.waves[s.name]
  }, [route])

  useFrame((state) => {
    const m = mesh.current
    if (!m) return
    const prog = Math.min(1, fx.clock.t / fx.clock.duration)
    const k = smooth(Math.min(1, Math.max(0, (prog - h0) / Math.max(0.001, h1 - h0))))
    let u = ua + (ub - ua) * k
    const seg = route.segmentAt(u)
    const span = seg.b - seg.a
    const time = state.clock.elapsedTime
    if (spec.churn) {
      u += Math.sin(fx.clock.t * 1.6) * spec.churn * span * 0.5 + Math.sin(fx.clock.t * 3.7) * spec.churn * span * 0.15
      u = Math.min(seg.b - span * 0.06, Math.max(seg.a + span * 0.18, u))
    }
    route.path.at(u, tmp.p)
    fx.deform?.(tmp.p)
    route.path.tangentAt(u, tmp.t)
    const lumen = route.path.radiusAt(u)
    let r = spec.size ?? THREE.MathUtils.clamp(lumen * 0.78, 0.035, 0.085)
    if (spec.grow) r *= 0.35 + 0.65 * smooth(Math.min(1, prog * 1.6))
    m.position.copy(tmp.p)
    tmp.q.setFromUnitVectors(tmp.z, tmp.t)
    m.quaternion.copy(tmp.q)
    const inTube = lumen < 0.11
    m.scale.set(r * (inTube ? 0.92 : 1), r * (inTube ? 0.92 : 1), r * (inTube ? 1.35 : 1.05))
    const u2 = mat.userData.uniforms
    u2.uTime.value = time
    u2.uWobble.value = spec.churn ? 1.6 : 1
    u2.uColor.value.copy(c0).lerp(c1, smooth(prog))
    fx.trackers.bolus = (fx.trackers.bolus ?? new THREE.Vector3()).copy(tmp.p)
    // peristalsis: a contraction ring just behind the bolus pushes it forward
    for (const s of route.segments) delete fx.waves[s.name]
    if (spec.squeeze && seg.name !== 'mouth') {
      const segLen = route.path.length * span
      const local = (u - seg.a) / span
      const behind = (r * 2.2) / segLen
      fx.waves[seg.name] = { u: [local - behind, local - behind * 3.2], amp: [spec.squeeze, spec.squeeze * 0.6], width: Math.max(0.012, (r * 1.1) / segLen) }
    }
  })

  return (
    <mesh ref={mesh} material={mat} renderOrder={3}>
      <icosahedronGeometry args={[1, 4]} />
    </mesh>
  )
}
