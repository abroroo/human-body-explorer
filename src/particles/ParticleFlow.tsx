import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { fx } from '../core/fx'
import { useApp } from '../core/store'
import type { Path3 } from '../core/paths'

/**
 * A directed graph of path segments that particles travel along. When a particle reaches the
 * end of a segment it picks one of `next` (weighted); with no `next` it respawns at a start
 * segment. Covers simple streams (one segment) and full networks (blood circulation).
 */
export interface FlowSeg {
  path: Path3
  next?: number[]
  weights?: number[]
  /** colour at start / end of the segment (lerped) */
  color?: [string, string] | string
  /** speed multiplier on this segment */
  speed?: number
  /** fraction of lumen radius particles may wander from the centerline (default 0.55) */
  spread?: number
  /** size multiplier; 0 = invisible (e.g. a capillary jump) */
  size?: number
}

export interface ParticleFlowProps {
  segs: FlowSeg[]
  /** segments where (re)spawned particles start */
  starts?: number[]
  startWeights?: number[]
  count: number
  /** base speed, scene units per second */
  speed?: number
  /** base particle radius, scene units */
  size?: number
  /** number of particle kinds; colorFn can colour by kind */
  kinds?: number[]
  colorFn?: (seg: number, u: number, kind: number, out: THREE.Color) => void
  sizeFn?: (seg: number, u: number, kind: number) => number
  /** per-kind routing: weights over the segment's `next` (overrides seg.weights when it returns an array) */
  weightsFn?: (seg: number, kind: number) => number[] | undefined
  /** spread particles over the whole network at start instead of all at the start segments */
  prewarm?: boolean
  /** follows the tour clock (stops when paused); default true */
  tourTime?: boolean
  emissive?: number
  geometry?: 'sphere' | 'disc' | 'cube'
  /** fade in over the first second */
  fadeIn?: boolean
  /** publish the first particle position as a camera tracker */
  tracker?: string
  renderOrder?: number
  /**
   * apply fx.deform (pregnancy organ displacement) to particle positions; default false.
   * The Flow effect turns it on for maternal-body flows; micro scenes and paths that are already
   * in pregnant space (uterine arteries, cord) leave it off.
   */
  deform?: boolean
}

const tmpC = new THREE.Color()
const tmpC2 = new THREE.Color()
const tmpP = new THREE.Vector3()
const tmpM = new THREE.Matrix4()
const tmpQ = new THREE.Quaternion()
const tmpS = new THREE.Vector3()

function pick(weights: number[] | undefined, n: number) {
  if (!weights) return Math.floor(Math.random() * n)
  let total = 0
  for (const w of weights) total += w
  let r = Math.random() * total
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i]
    if (r <= 0) return i
  }
  return weights.length - 1
}

export function ParticleFlow(props: ParticleFlowProps) {
  const { segs, count, speed = 0.6, size = 0.02, emissive = 0.35, tourTime = true } = props
  const mesh = useRef<THREE.InstancedMesh>(null)
  // default spawn points: every segment that no other segment flows into
  const starts = useMemo(() => {
    if (props.starts) return props.starts
    const targets = new Set(segs.flatMap((s) => s.next ?? []))
    const roots = segs.map((_, i) => i).filter((i) => !targets.has(i))
    return roots.length ? roots : segs.map((_, i) => i)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segs, props.starts])

  const geo = useMemo(() => {
    if (props.geometry === 'cube') return new THREE.BoxGeometry(1.4, 1.4, 1.4)
    if (props.geometry === 'disc') return new THREE.CylinderGeometry(1, 1, 0.45, 14).rotateX(Math.PI / 2)
    return new THREE.IcosahedronGeometry(1, 1)
  }, [props.geometry])

  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0, transparent: false })
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * ${emissive.toFixed(2)};`,
      )
    }
    return m
  }, [emissive])

  const colors = useMemo(
    () =>
      segs.map((s) => {
        const c = s.color ?? '#ffffff'
        return typeof c === 'string' ? [new THREE.Color(c), new THREE.Color(c)] : [new THREE.Color(c[0]), new THREE.Color(c[1])]
      }),
    [segs],
  )

  const state = useMemo(() => {
    const seg = new Uint16Array(count)
    const u = new Float32Array(count)
    const mult = new Float32Array(count)
    const a = new Float32Array(count)
    const b = new Float32Array(count)
    const kind = new Uint8Array(count)
    const age = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      seg[i] = starts[pick(props.startWeights, starts.length)]
      u[i] = props.prewarm ? Math.random() : -Math.random() * 1.2 // staggered entry
      mult[i] = 0.75 + Math.random() * 0.5
      const r = Math.sqrt(Math.random()), th = Math.random() * Math.PI * 2
      a[i] = r * Math.cos(th)
      b[i] = r * Math.sin(th)
      kind[i] = props.kinds ? pick(props.kinds, props.kinds.length) : 0
      age[i] = 0
    }
    if (props.prewarm) {
      // distribute over all reachable segments proportional to length
      const lens = segs.map((s) => (s.size === 0 ? s.path.length * 0.3 : s.path.length))
      for (let i = 0; i < count; i++) seg[i] = pick(lens, segs.length)
    }
    return { seg, u, mult, a, b, kind, age }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, segs])

  useEffect(() => {
    const m = mesh.current
    if (!m) return
    for (let i = 0; i < count; i++) m.setColorAt(i, tmpC.set('#ffffff'))
    m.instanceColor!.needsUpdate = true
  }, [count])

  const fade = useRef(props.fadeIn ? 0 : 1)

  /** move every particle along its segment graph by dt seconds */
  const advance = (dt: number) => {
    const { seg, u, mult, kind, age } = state
    for (let i = 0; i < count; i++) {
      const s = segs[seg[i]]
      const L = Math.max(0.01, s.path.length)
      u[i] += (dt * speed * mult[i] * (s.speed ?? 1)) / L
      age[i] += dt
      if (u[i] >= 1) {
        if (s.next?.length) {
          seg[i] = s.next[pick(props.weightsFn?.(seg[i], kind[i]) ?? s.weights, s.next.length)]
          u[i] = 0
        } else {
          seg[i] = starts[pick(props.startWeights, starts.length)]
          u[i] = 0
          age[i] = 0
          if (props.kinds) kind[i] = pick(props.kinds, props.kinds.length)
        }
      }
    }
  }

  // when the tour clock jumps forward (deep link / seek), fast-forward the particles to match
  const lastClock = useRef(fx.clock.t)

  useFrame((_, dtRaw) => {
    const m = mesh.current
    if (!m) return
    if (tourTime) {
      const jump = fx.clock.t - lastClock.current
      if (jump > 0.5) for (let k = Math.min(jump, 8); k > 0; k -= 0.05) advance(0.05)
      lastClock.current = fx.clock.t
    }
    const { playing, speed: tourSpeed } = useApp.getState().tour
    const dt = Math.min(dtRaw, 0.05) * (tourTime ? (playing ? tourSpeed : 0) : 1)
    fade.current = Math.min(1, fade.current + dtRaw * 1.2)
    advance(dt)
    const { seg, u, a, b, kind, age } = state
    for (let i = 0; i < count; i++) {
      const cs = segs[seg[i]]
      const uu = Math.max(0, u[i])
      let sc = u[i] < 0 ? 0 : size * (cs.size ?? 1) * fade.current
      if (props.sizeFn) sc *= props.sizeFn(seg[i], uu, kind[i])
      // soft fade at the very start of a spawn and the end of a dead-end segment
      if (!cs.next?.length && uu > 0.94) sc *= (1 - uu) / 0.06
      if (age[i] < 0.25 && !props.prewarm) sc *= age[i] / 0.25
      cs.path.atOffset(uu, a[i], b[i], cs.spread ?? 0.55, tmpP)
      if (props.deform && fx.deform) fx.deform(tmpP)
      tmpS.setScalar(Math.max(sc, 0.00001))
      tmpM.compose(tmpP, tmpQ, tmpS)
      m.setMatrixAt(i, tmpM)
      if (props.colorFn) props.colorFn(seg[i], uu, kind[i], tmpC)
      else {
        const [c0, c1] = colors[seg[i]]
        tmpC.copy(c0).lerp(c1, uu)
      }
      m.setColorAt(i, tmpC2.copy(tmpC))
      if (i === 0 && props.tracker) {
        fx.trackers[props.tracker] = (fx.trackers[props.tracker] ?? new THREE.Vector3()).copy(tmpP)
      }
    }
    m.instanceMatrix.needsUpdate = true
    m.instanceColor!.needsUpdate = true
  })

  return <instancedMesh ref={mesh} args={[geo, mat, count]} frustumCulled={false} renderOrder={props.renderOrder ?? 2} />
}
