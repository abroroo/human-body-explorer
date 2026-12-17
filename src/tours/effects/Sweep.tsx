import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { fx } from '../../core/fx'
import type { EffectSpec } from '../types'
import { routeFor } from './Bolus'
import type { EffectProps } from './index'

export interface SweepSpec extends EffectSpec {
  type: 'sweep'
  /** stretch of the food route where the debris lies, and where the front travels */
  from: string | number
  to: string | number
  /** part of the step during which the front moves (same as routeWave's hold), default [0.05, 0.95] */
  hold?: [number, number]
  /** front does not move: debris just lies there */
  idle?: boolean
  count?: number
  size?: number
  palette?: string[]
  /** how far ahead of the wave front pushed debris rides (scene units) */
  ahead?: number
  /** debris spread across the lumen (fraction of the radius) */
  spread?: number
  /** where pushed debris piles up at the end (route address), default: just past `to` */
  stop?: string | number
  /** soft glow marking the contraction front (colour) */
  glow?: string
}

/**
 * Debris scattered along the gut that a travelling contraction (a routeWave with the same
 * from/to/hold) sweeps ahead of itself: the migrating motor complex clearing the small intestine,
 * or a mass movement pushing stool toward the rectum.
 */
export function Sweep({ spec }: EffectProps<SweepSpec>) {
  const route = routeFor()
  const mesh = useRef<THREE.InstancedMesh>(null)
  const ua = route.u(spec.from), ub = route.u(spec.to)
  const count = spec.count ?? 90
  const L = route.path.length

  const data = useMemo(() => {
    const palette = (spec.palette ?? ['#b89f80', '#9cc070', '#e2d8c6']).map((c) => new THREE.Color(c))
    const u0 = new Float32Array(count), ahead = new Float32Array(count), a = new Float32Array(count), b = new Float32Array(count), s = new Float32Array(count), ph = new Float32Array(count)
    const col: THREE.Color[] = []
    for (let i = 0; i < count; i++) {
      u0[i] = ua + (ub - ua) * Math.pow(Math.random(), 0.9)
      ahead[i] = ((spec.ahead ?? 0.12) * (0.25 + 0.75 * Math.random())) / L
      const r = Math.sqrt(Math.random()), th = Math.random() * Math.PI * 2
      a[i] = r * Math.cos(th)
      b[i] = r * Math.sin(th)
      s[i] = 0.6 + Math.random() * 0.8
      ph[i] = Math.random() * 10
      col.push(palette[i % palette.length])
    }
    return { u0, ahead, a, b, s, ph, col }
  }, [count, ua, ub, L, spec.palette, spec.ahead])

  const geo = useMemo(() => new THREE.IcosahedronGeometry(1, 1), [])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, emissive: '#000000' }), [])
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }), [])
  const colored = useRef(false)
  const glow = useRef<THREE.Mesh>(null)
  const glowMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: spec.glow ?? '#ffd9a8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    [spec.glow],
  )
  const stop = spec.stop !== undefined ? route.u(spec.stop) : Math.min(1, ub + 0.4 / L)

  useFrame((state) => {
    const m = mesh.current
    if (!m) return
    if (!colored.current) {
      data.col.forEach((c, i) => m.setColorAt(i, c))
      m.instanceColor!.needsUpdate = true
      colored.current = true
    }
    const [h0, h1] = spec.hold ?? [0.05, 0.95]
    const prog = Math.min(1, fx.clock.t / Math.max(0.001, fx.clock.duration))
    const k = Math.min(1, Math.max(0, (prog - h0) / (h1 - h0)))
    const front = spec.idle ? -1 : ua + (ub - ua) * k
    const time = state.clock.elapsedTime
    const fade = Math.min(1, fx.clock.t / 0.6)
    for (let i = 0; i < count; i++) {
      let u = data.u0[i]
      const pushed = !spec.idle && u < front + data.ahead[i]
      if (pushed) u = Math.min(stop - data.ahead[i] * 0.5, front + data.ahead[i])
      const wob = pushed ? 0.05 : 0.15
      route.path.atOffset(
        u,
        data.a[i] + Math.sin(time * 1.3 + data.ph[i]) * wob,
        data.b[i] + Math.cos(time * 1.1 + data.ph[i]) * wob,
        spec.spread ?? 0.6,
        tmp.p,
      )
      tmp.q.setFromAxisAngle(tmp.up, data.ph[i] + time * 0.4)
      tmp.s.setScalar((spec.size ?? 0.018) * data.s[i] * fade)
      m.setMatrixAt(i, tmp.m.compose(tmp.p, tmp.q, tmp.s))
    }
    m.instanceMatrix.needsUpdate = true
    const g = glow.current
    if (g) {
      const on = !spec.idle && k > 0 && k < 1
      if (on) {
        route.path.at(front, tmp.p)
        g.position.copy(tmp.p)
        g.scale.setScalar(route.path.radiusAt(front) * 1.7)
      }
      glowMat.opacity = on ? 0.22 + 0.1 * Math.sin(time * 6) : 0
    }
  })

  return (
    <>
      <instancedMesh ref={mesh} args={[geo, mat, count]} frustumCulled={false} renderOrder={3} />
      {spec.glow && (
        <mesh ref={glow} material={glowMat} renderOrder={6}>
          <sphereGeometry args={[1, 20, 14]} />
        </mesh>
      )}
    </>
  )
}
