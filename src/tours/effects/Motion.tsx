import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { organMeshes } from '../../core/anatomy'
import { fx } from '../../core/fx'
import { useApp } from '../../core/store'
import { tubeGeometry } from '../../core/geometry'
import { Path3 } from '../../core/paths'
import { EPIGLOTTIS_HINGE } from '../../systems/digestive/mouth'
import type { EffectSpec } from '../types'
import { routeFor, smooth } from './Bolus'
import type { EffectProps } from './index'

const playingDt = (dt: number) => {
  const { playing, speed } = useApp.getState().tour
  return playing ? Math.min(dt, 0.05) * speed : 0
}

// ---------------------------------------------------------------------------------------------
// waves: repeating contraction waves on one organ (stomach churning, segmentation, ureters)
// ---------------------------------------------------------------------------------------------
export interface WavesSpec extends EffectSpec {
  type: 'waves'
  organ: string
  count?: number
  /** lumen-units per second */
  speed?: number
  amp?: number
  width?: number
  u0?: number
  u1?: number
}

export function Waves({ spec }: EffectProps<WavesSpec>) {
  const phase = useRef(0)
  useEffect(() => () => void delete fx.waves[spec.organ], [spec.organ])
  useFrame((_, dt) => {
    const { count = 3, speed = 0.12, amp = 0.02, width = 0.04, u0 = 0, u1 = 1 } = spec
    phase.current += playingDt(dt) * speed
    const u: number[] = [], a: number[] = []
    for (let i = 0; i < Math.min(count, 4); i++) {
      const f = (phase.current / (u1 - u0) + i / count) % 1
      u.push(u0 + f * (u1 - u0))
      a.push(amp * Math.sin(Math.PI * f)) // grows then fades along its run
    }
    fx.waves[spec.organ] = { u, amp: a, width }
  })
  return null
}

// ---------------------------------------------------------------------------------------------
// routeWave: one strong contraction sweeping along the food route (MMC, mass movement)
// ---------------------------------------------------------------------------------------------
export interface RouteWaveSpec extends EffectSpec {
  type: 'routeWave'
  from: string | number
  to: string | number
  amp?: number
  /** wave length relative to a 10 cm reference */
  width?: number
  hold?: [number, number]
  /** publish the wave front as a camera tracker */
  tracker?: string
}

export function RouteWave({ spec }: EffectProps<RouteWaveSpec>) {
  const route = routeFor()
  const ua = route.u(spec.from), ub = route.u(spec.to)
  useEffect(() => () => {
    for (const s of route.segments) delete fx.waves[s.name]
  }, [route])
  const p = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    const [h0, h1] = spec.hold ?? [0.05, 0.95]
    const prog = Math.min(1, fx.clock.t / fx.clock.duration)
    const k = Math.min(1, Math.max(0, (prog - h0) / (h1 - h0)))
    const u = ua + (ub - ua) * k
    for (const s of route.segments) delete fx.waves[s.name]
    const seg = route.segmentAt(u)
    const span = seg.b - seg.a
    const segLen = route.path.length * span
    const local = (u - seg.a) / span
    const w = ((spec.width ?? 1) * 0.05) / segLen
    const amp = (spec.amp ?? 0.03) * Math.sin(Math.PI * Math.min(1, k * 1.0001)) ** 0.3
    fx.waves[seg.name] = { u: [local, local - w * 1.5], amp: [amp, amp * 0.55], width: w }
    // keep the tail of the wave visible on the previous segment right after a hand-over
    const prevIdx = route.segments.indexOf(seg) - 1
    if (prevIdx >= 0 && local < w * 3) {
      const prev = route.segments[prevIdx]
      const pl = route.path.length * (prev.b - prev.a)
      fx.waves[prev.name] = { u: [1 + (local * segLen) / pl], amp: [amp], width: (w * segLen) / pl }
    }
    if (spec.tracker) {
      route.path.at(u, p)
      fx.trackers[spec.tracker] = (fx.trackers[spec.tracker] ?? new THREE.Vector3()).copy(p)
    }
  })
  return null
}

// ---------------------------------------------------------------------------------------------
// pulse: rhythmic size change (heart beat, gallbladder squeeze)
// ---------------------------------------------------------------------------------------------
export interface PulseSpec extends EffectSpec {
  type: 'pulse'
  organ: string
  amp?: number
  /** beats per second */
  rate?: number
  style?: 'sine' | 'heart' | 'squeeze'
}

export function Pulse({ spec }: EffectProps<PulseSpec>) {
  const t = useRef(0)
  useEffect(() => () => void delete fx.pulse[spec.organ], [spec.organ])
  useFrame((_, dt) => {
    t.current += playingDt(dt)
    const { amp = 0.04, rate = 1.1, style = 'sine' } = spec
    const ph = (t.current * rate) % 1
    let s = 0
    if (style === 'heart') {
      // lub-dub: quick contraction then relaxation
      s = -Math.exp(-((ph - 0.12) ** 2) / 0.004) - 0.55 * Math.exp(-((ph - 0.32) ** 2) / 0.004)
    } else if (style === 'squeeze') {
      s = -smooth(Math.min(1, fx.clock.t / fx.clock.duration / 0.5))
    } else s = Math.sin(ph * Math.PI * 2)
    fx.pulse[spec.organ] = 1 + amp * s
  })
  return null
}

// ---------------------------------------------------------------------------------------------
// jaw: chewing (mandible + lower teeth rotate about the jaw joint)
// ---------------------------------------------------------------------------------------------
export interface JawSpec extends EffectSpec {
  type: 'jaw'
  rate?: number
  amp?: number
}

const JAW_PIVOT = new THREE.Vector3(0, 3.52, -0.02)

export function Jaw({ spec }: EffectProps<JawSpec>) {
  const t = useRef(0)
  const q = useMemo(() => new THREE.Quaternion(), [])
  const ax = useMemo(() => new THREE.Vector3(1, 0, 0), [])
  const parts = () => [...organMeshes('jaw'), ...organMeshes('mouth').filter((m) => m.name === 'lowerTeeth')]
  useEffect(
    () => () => {
      for (const m of parts()) {
        m.quaternion.identity()
        m.position.set(0, 0, 0)
      }
    },
    [],
  )
  useFrame((_, dt) => {
    t.current += playingDt(dt)
    const { rate = 1.4, amp = 0.09 } = spec
    const ang = amp * (0.5 - 0.5 * Math.cos(t.current * rate * Math.PI * 2))
    q.setFromAxisAngle(ax, ang)
    for (const m of parts()) {
      m.quaternion.copy(q)
      m.position.copy(JAW_PIVOT).sub(JAW_PIVOT.clone().applyQuaternion(q))
    }
  })
  return null
}

// ---------------------------------------------------------------------------------------------
// epiglottis: folds down over the airway while swallowing
// ---------------------------------------------------------------------------------------------
export interface EpiglottisSpec extends EffectSpec {
  type: 'epiglottis'
  window?: [number, number]
}

const EPI_PIVOT = new THREE.Vector3(...EPIGLOTTIS_HINGE)

export function Epiglottis({ spec }: EffectProps<EpiglottisSpec>) {
  const q = useMemo(() => new THREE.Quaternion(), [])
  const ax = useMemo(() => new THREE.Vector3(1, 0, 0), [])
  const part = () => organMeshes('pharynx').find((m) => m.name === 'epiglottis')
  useEffect(
    () => () => {
      const m = part()
      if (m) {
        m.quaternion.identity()
        m.position.set(0, 0, 0)
      }
    },
    [],
  )
  useFrame(() => {
    const [a, b] = spec.window ?? [0.25, 0.75]
    const prog = fx.clock.t / fx.clock.duration
    const k = prog < a ? smooth(Math.max(0, (prog - a + 0.1) / 0.1)) : prog > b ? smooth(Math.max(0, 1 - (prog - b) / 0.1)) : 1
    const m = part()
    if (!m) return
    // fold back and down over the larynx inlet
    q.setFromAxisAngle(ax, -1.3 * k)
    m.quaternion.copy(q)
    m.position.copy(EPI_PIVOT).sub(EPI_PIVOT.clone().applyQuaternion(q))
  })
  return null
}

// ---------------------------------------------------------------------------------------------
// routeLine: a glowing line drawn progressively along (part of) the food route
// ---------------------------------------------------------------------------------------------
export interface RouteLineSpec extends EffectSpec {
  type: 'routeLine'
  from?: string | number
  to?: string | number
  color?: string
  radius?: number
}

export function RouteLine({ spec }: EffectProps<RouteLineSpec>) {
  const route = routeFor()
  const geo = useMemo(() => {
    const p = route.path.slice(route.u(spec.from ?? 0), route.u(spec.to ?? 1))
    const thin = new Path3(p.pts, new Float32Array(p.n).fill(spec.radius ?? 0.012))
    return tubeGeometry(thin, 6, 1, false)
  }, [route, spec.from, spec.to, spec.radius])
  const mesh = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const prog = smooth(Math.min(1, (fx.clock.t / fx.clock.duration) / 0.8))
    const count = geo.index!.count
    geo.setDrawRange(0, Math.floor((count * prog) / 6) * 6)
  })
  return (
    <mesh ref={mesh} geometry={geo} renderOrder={4}>
      <meshBasicMaterial color={spec.color ?? '#ffd38a'} transparent opacity={0.9} depthTest={false} />
    </mesh>
  )
}
