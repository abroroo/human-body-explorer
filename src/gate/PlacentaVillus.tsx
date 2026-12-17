import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { isFlying } from '../core/camera'
import { useApp } from '../core/store'
import { damp, ease, usePrefersReducedMotion } from '../design/motion'
import { DAMPING, DURATION, LOW_QUALITY, REDUCED_MOTION } from '../design/tokens'
import { useMicroAnchors } from '../micro/common'
import { ParticleFlow } from '../particles/ParticleFlow'
import { getSceneWeek } from '../shared/selectors'
import { isJourney, type GateState, type SubstanceId } from '../shared/types'
import { TOUR_BY_ID } from '../tours'
import { behaviourOf, type Behaviour } from './behaviour'
import { placentaVillusAt } from './index'
import { GATE_PALETTE, moteGeometry, moteMaterial, siteMaterial, tissueMat, type TissueUniforms } from './materials'
import { FETAL_SPEED, GateSim } from './sim'
import { useGate } from './store'
import { fitBox, gateView, resetGateView } from './view'
import { buildVillus, clampToMaternal, VILLUS } from './villus'

/**
 * The placental villus close-up, drawn at the placenta (placentaVillusAt). Two uses:
 * - interactive (gate:interactive): follows useGate; the dragged substance previews its sites, a
 *   drop blooms where the user let go and crosses the way its transport mode says. Real time.
 * - journey (gate:villus): the meal's substances crossing, on the tour clock (pauses with it).
 * Draw calls: about 14. Particles are instanced; nothing is allocated per frame.
 */
export type VillusMode = { kind: 'interactive' } | { kind: 'journey'; substances: SubstanceId[] }

const MOTE = 0.085
const SITE_SCALE = { transporters: 0.017, pumps: 0.027, dedicated: 0.026 } as const
const SITE_FORMS = ['transporters', 'pumps', 'dedicated'] as const
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0)

// scratch (module level: one villus is on screen at a time; nothing here is state)
const V = new THREE.Vector3(), W = new THREE.Vector3(), NDC = new THREE.Vector2()
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), COL = new THREE.Color()
const RAY = new THREE.Raycaster(), PLANE = new THREE.Plane()
const PROBES = [
  new THREE.Vector3(0, VILLUS.H - VILLUS.CENTER + 0.04, 0),
  new THREE.Vector3(0, 0.15 - VILLUS.CENTER, 0),
  new THREE.Vector3(-VILLUS.R - 0.02, 0.1, 0),
  new THREE.Vector3(VILLUS.R + 0.02, 0.1, 0),
]

function activeWeek() {
  const id = useApp.getState().tour.id
  const t = id ? TOUR_BY_ID[id] : null
  return isJourney(t) ? t.week : getSceneWeek()
}

export function PlacentaVillus({ mode }: { mode: VillusMode }) {
  const low = useApp((s) => s.quality === 'low')
  const reduced = usePrefersReducedMotion()
  const interactive = mode.kind === 'interactive'
  const at = useMemo(() => new THREE.Vector3(...placentaVillusAt(activeWeek())), [])
  const { camera, size } = useThree()

  const built = useMemo(() => {
    const v = buildVillus({ low, colors: GATE_PALETTE })
    const mats = {
      // the cell layer seen from outside: cool, thin, rim-lit, light coming through
      outer: tissueMat({ color: GATE_PALETTE.membrane, rimColor: GATE_PALETTE.rim, rim: 0.5, glow: 0.05, vertexColors: true, mottle: 0.1, through: { tint: GATE_PALETTE.through, amount: 0.16, thin: 0.9 } }),
      // the baby's side: rosy and quiet, a soft glow from within
      inner: tissueMat({ color: GATE_PALETTE.core, rimColor: GATE_PALETTE.coreRim, rim: 0.55, glow: 0.02, vertexColors: true, mottle: 0.1, through: { tint: GATE_PALETTE.coreThrough, amount: 0.24, thin: 0.35 }, depthShade: 0.55 }),
      // the layer in section, the gate itself: its colour graded across it by vertex colour
      band: tissueMat({ color: new THREE.Color(1, 1, 1), rimColor: GATE_PALETTE.rim, rim: 0.3, glow: 0.3, vertexColors: true, mottle: 0.14, shimmer: true, roughness: 0.8, through: { tint: GATE_PALETTE.through, amount: 0.14, thin: 1 } }),
      vessels: tissueMat({ color: new THREE.Color(1, 1, 1), rimColor: GATE_PALETTE.coreRim, rim: 0.45, glow: 0.08, vertexColors: true, mottle: 0.06, through: { tint: GATE_PALETTE.coreThrough, amount: 0.12, thin: 0.8 }, depthShade: 0.35 }),
      nuclei: tissueMat({ color: GATE_PALETTE.nuclei, rimColor: GATE_PALETTE.through, rim: 0.3, glow: 0.12, mottle: 0, through: { tint: GATE_PALETTE.through, amount: 0.08, thin: 1 } }),
      fringe: tissueMat({ color: GATE_PALETTE.fringe, rimColor: GATE_PALETTE.rim, rim: 0.4, glow: 0.45, mottle: 0 }),
      neighbours: tissueMat({ color: GATE_PALETTE.neighbour, rimColor: GATE_PALETTE.rim, rim: 0.55, glow: 0.05, translucent: true, opacity: 0.22, mottle: 0.12 }),
    }
    const sphere = new THREE.SphereGeometry(1, 10, 6)
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
    const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[]) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length)
      list.forEach((m, i) => im.setMatrixAt(i, m))
      im.instanceMatrix.needsUpdate = true
      im.computeBoundingSphere()
      return im
    }
    const nuclei = inst(sphere, mats.nuclei.material, v.nuclei)
    const fringe = inst(box, mats.fringe.material, v.fringe)
    const neighbours = inst(v.neighbourGeo, mats.neighbours.material, v.neighbours.map((n) => n.m))
    v.neighbours.forEach((n, i) => neighbours.setColorAt(i, COL.setScalar(n.shade)))
    neighbours.instanceColor!.needsUpdate = true

    // substances: one instanced draw of glowing motes, each with its motion (streak, arrival ring)
    const capacity = Math.round(150 * (low ? LOW_QUALITY.particleCount : 1))
    const quad = moteGeometry(capacity)
    const haloQuad = moteGeometry(4)
    const moteMat = moteMaterial()
    const motes = new THREE.InstancedMesh(quad, moteMat, capacity)
    motes.frustumCulled = false
    motes.renderOrder = 9
    for (let i = 0; i < capacity; i++) {
      motes.setMatrixAt(i, M4.makeScale(0, 0, 0))
      motes.setColorAt(i, COL.setScalar(0))
    }
    // the sites, one form per kind of site so a still frame tells them apart: a thin ring for a
    // transporter, a thick ring with a glow for a pump, an open hook facing the mother's blood for
    // a dedicated carrier. One instanced draw per form; a site not shown has scale 0.
    const siteMat = siteMaterial()
    const formGeo = {
      transporters: new THREE.TorusGeometry(1, 0.15, 6, 28),
      pumps: new THREE.TorusGeometry(1, 0.32, 8, 28),
      // the gap (a quarter turn) turned to face +x, which the site's frame points outward
      dedicated: new THREE.TorusGeometry(1, 0.24, 6, 24, Math.PI * 1.5).rotateZ(-Math.PI * 1.75),
    }
    const glowDisc = new THREE.CircleGeometry(1, 24)
    const glowMat = siteMaterial()
    glowMat.blending = THREE.AdditiveBlending
    const mkSites = (geo: THREE.BufferGeometry, mat: THREE.Material, order: number) => {
      const im = new THREE.InstancedMesh(geo, mat, v.sites.length)
      im.frustumCulled = false
      im.renderOrder = order
      for (let i = 0; i < v.sites.length; i++) {
        im.setMatrixAt(i, M4.makeScale(0, 0, 0))
        im.setColorAt(i, COL.setScalar(0))
      }
      return im
    }
    const forms = {
      transporters: mkSites(formGeo.transporters, siteMat, 8),
      pumps: mkSites(formGeo.pumps, siteMat, 8),
      dedicated: mkSites(formGeo.dedicated, siteMat, 8),
    }
    const pumpGlow = mkSites(glowDisc, glowMat, 7)
    // each site's frame: z along the cut face's normal, x along the outward normal in that plane
    const siteQ = v.sites.map((s) => {
      const z = s.face.clone()
      const x = s.normal.clone().addScaledVector(z, -s.normal.dot(z)).normalize()
      const y = new THREE.Vector3().crossVectors(z, x)
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
    })
    // a soft cool light behind the villus for depth, and a warm one inside it: the baby's side
    const haloMat = moteMaterial()
    haloMat.uniforms.uCore.value = 0.0001
    const halo = new THREE.InstancedMesh(haloQuad, haloMat, 4)
    halo.setMatrixAt(0, M4.compose(V.set(0, 0.05, -0.9), Q.identity(), S.setScalar(4.4)))
    halo.setColorAt(0, COL.copy(GATE_PALETTE.halo).multiplyScalar(0.24))
    // the mother's blood around it: a faint warm-red haze to either side
    halo.setMatrixAt(1, M4.compose(V.set(-0.62, 0.1, -0.35), Q.identity(), S.set(1.5, 3.4, 1)))
    halo.setColorAt(1, COL.copy(GATE_PALETTE.maternalHaze).multiplyScalar(0.16))
    halo.setMatrixAt(2, M4.compose(V.set(0.62, 0.1, -0.35), Q.identity(), S.set(1.5, 3.4, 1)))
    halo.setColorAt(2, COL.copy(GATE_PALETTE.maternalHaze).multiplyScalar(0.16))
    halo.setMatrixAt(3, M4.compose(V.set(0, 0.0, -0.12), Q.identity(), S.set(0.9, 2.0, 1)))
    halo.setColorAt(3, COL.copy(GATE_PALETTE.warmth).multiplyScalar(0.07))
    halo.frustumCulled = false
    halo.renderOrder = -1

    const sim = new GateSim({ sites: v.sites, streams: v.streams }, capacity)
    const all = [mats.outer, mats.inner, mats.band, mats.vessels, mats.nuclei, mats.fringe, mats.neighbours]
    const dispose = () => {
      for (const im of [nuclei, fringe, neighbours, motes, halo, pumpGlow, ...Object.values(forms)]) im.dispose()
      v.dispose()
      for (const g of [sphere, box, quad, haloQuad, glowDisc, ...Object.values(formGeo)]) g.dispose()
      for (const m of all) m.material.dispose()
      for (const m of [moteMat, siteMat, glowMat, haloMat]) m.dispose()
    }
    return { v, mats, all, nuclei, fringe, neighbours, motes, forms, pumpGlow, siteMat, glowMat, siteQ, halo, haloMat, moteMat, sim, capacity, dispose }
  }, [low])

  useEffect(() => () => built.dispose(), [built])

  const anchors = useMemo(() => {
    const out: Record<string, THREE.Vector3> = {}
    for (const [k, p] of Object.entries(built.v.anchors)) out[k] = p.clone().add(at)
    return out
  }, [built, at])
  useMicroAnchors(anchors)

  // what the particles show, and how far each layer has faded in (transient, per frame)
  const live = useRef({
    t: 0,
    fadeIn: 0,
    gate: null as GateState | null,
    shown: null as Behaviour | null,
    pending: undefined as Behaviour | null | undefined,
    pendingStart: false,
    moteFade: 0,
    moteTarget: 0,
    siteAlpha: 0,
    siteTarget: 0,
    hover: 0,
    lean: 0,
    nudgeAt: -1,
  })
  // a rebuild for another quality tier (the shell lowers it when frames run slow) must not blank the
  // scene: the new materials take the fade already reached, and the current gate state is applied
  // again to the new simulation on the next frame
  useEffect(() => {
    const l = live.current
    const k = ease.enter(Math.min(1, l.fadeIn))
    for (const m of built.all) m.material.opacity = (m.material.userData.baseOpacity ?? 1) * k
    l.gate = null
    l.shown = null
  }, [built])

  const rig = useRef<THREE.Group>(null)
  const root = useRef<THREE.Group>(null)
  const backdrop = useRef<THREE.Group>(null)
  // where the close-up sits and how big: the authored placement unless the viewport needs another
  const fit = useRef({ pos: new THREE.Vector3(), scale: 1, ready: false })

  // journey close-up: its substances, mid-flow from the first frame
  const journeyKey = mode.kind === 'journey' ? mode.substances.join(',') : ''
  useEffect(() => {
    if (mode.kind !== 'journey') return
    const kinds = mode.substances.map(behaviourOf)
    built.sim.configure(kinds)
    built.sim.start({ cloud: null, loop: !reduced, firstWave: Math.round(built.capacity * 0.35), prewarm: reduced ? 0 : 2.6 })
    live.current.moteTarget = live.current.moteFade = 1
    live.current.siteTarget = 1
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [built, journeyKey, reduced])

  // the gate closes: back to idle, nothing left on screen
  useEffect(() => {
    if (!interactive) return
    return () => {
      useGate.getState().reset()
      resetGateView()
    }
  }, [interactive])

  /** applies the substance chosen while the old one fades out */
  const applyPending = () => {
    const l = live.current
    if (l.pending === undefined) return
    built.sim.configure(l.pending ? [l.pending] : [])
    built.sim.start({ cloud: null, loop: false, firstWave: 0 })
    l.shown = l.pending
    l.pending = undefined
  }

  const startCrossing = (b: Behaviour) => {
    const l = live.current
    if (l.shown !== b) {
      built.sim.configure([b])
      l.shown = b
    }
    l.pending = undefined
    // where the user let go, on a plane just in front of the villus, pushed out into the mother's blood
    const r = rig.current
    let cloud: THREE.Vector3 | null = null
    if (r) {
      NDC.set(((gateView.drop.x - size.left) / size.width) * 2 - 1, -((gateView.drop.y - size.top) / size.height) * 2 + 1)
      RAY.setFromCamera(NDC, camera)
      r.getWorldPosition(W)
      V.copy(camera.position).sub(W).normalize()
      PLANE.setFromNormalAndCoplanarPoint(V, W.addScaledVector(V, VILLUS.R + 0.3))
      if (RAY.ray.intersectPlane(PLANE, V)) cloud = clampToMaternal(built.v.profile, r.worldToLocal(V)).clone()
    }
    built.sim.start({ cloud, loop: !reduced, firstWave: Math.round(built.capacity * 0.32 * (reduced ? REDUCED_MOTION.particleCount : 1)) })
    l.moteFade = 1
    l.moteTarget = 1
    l.siteTarget = 1
  }

  const onGate = (s: GateState) => {
    const l = live.current
    if (s.kind === 'crossing') {
      startCrossing(behaviourOf(s.substance))
      return
    }
    // dragging: preview the substance's sites; idle: clear. Fade what is there first.
    l.pending = s.kind === 'dragging' ? behaviourOf(s.substance) : null
    l.moteTarget = 0
    l.siteTarget = 0
    if (l.moteFade < 0.02 && l.siteAlpha < 0.02) applyPending()
  }

  useFrame((state, delta) => {
    const l = live.current
    const b = built
    const dt = Math.min(delta, 0.05)
    const tour = useApp.getState().tour
    const simDt = mode.kind === 'journey' ? (tour.playing ? dt * tour.speed : 0) : dt
    // the scene's own clock (sway, shimmer): a journey freezes at any frame when paused
    l.t += simDt
    const timeScale = reduced ? REDUCED_MOTION.particleSpeed : 1

    // the scene dissolves in (gentle, entering)
    if (l.fadeIn < 1) {
      // real elapsed time, so a slow first frame never leaves the tissue half dissolved
      l.fadeIn = Math.min(1, l.fadeIn + delta / DURATION.gentle)
      const k = ease.enter(l.fadeIn)
      for (const m of b.all) m.material.opacity = (m.material.userData.baseOpacity ?? 1) * k
    }

    if (interactive) {
      const g = useGate.getState().state
      if (g !== l.gate) {
        l.gate = g
        onGate(g)
      }
      if (l.pending !== undefined && l.moteFade < 0.02 && l.siteAlpha < 0.02) {
        applyPending()
        l.siteTarget = l.shown ? 0.4 : 0
      }
      const p = gateView.pointer
      if (g.kind === 'dragging' && l.shown) l.siteTarget = p.over ? 0.75 : 0.4
      // answer the dragged substance: glow toward its colour, lean a little toward it
      const hoverTarget = g.kind === 'dragging' ? (p.over ? 1 : 0.3) : 0
      if (gateView.nudge !== l.nudgeAt) {
        l.nudgeAt = gateView.nudge
        l.hover = Math.max(l.hover, 0.9)
      }
      l.hover = damp(l.hover, hoverTarget, hoverTarget > l.hover ? DAMPING.follow : DAMPING.settle, dt)
      const t = gateView.target
      const leanTarget = g.kind === 'dragging' && p.over && t.rx > 0 && !reduced ? THREE.MathUtils.clamp((p.x - t.cx) / (t.rx * 3), -1, 1) * 0.05 : 0
      l.lean = damp(l.lean, leanTarget, DAMPING.settle, dt)
    }

    l.moteFade = damp(l.moteFade, l.moteTarget, DAMPING.follow, dt)
    l.siteAlpha = damp(l.siteAlpha, l.siteTarget, l.siteTarget > l.siteAlpha ? DAMPING.settle : DAMPING.follow, dt)

    // tint and glow of the tissue
    const tint = l.shown ? colorOf(l.shown) : GATE_PALETTE.bandOuter
    for (const m of b.all) {
      const u: TissueUniforms = m.uniforms
      u.uTime.value = l.t
      u.uTint.value.copy(tint)
    }
    b.mats.outer.uniforms.uTintMix.value = 0.55 * l.hover
    b.mats.outer.uniforms.uRim.value = 0.55 + 0.7 * l.hover
    b.mats.band.uniforms.uTintMix.value = 0.4 * l.hover
    b.mats.band.uniforms.uGlow.value = 0.3 + 0.35 * l.hover
    const freeMode = l.shown?.transport.sites === 'anywhere' && l.shown.mechanism !== null
    b.mats.band.uniforms.uShimmer.value = freeMode ? 0.5 * l.siteAlpha : 0
    b.haloMat.uniforms.uOpacity.value = 1 + 0.8 * l.hover

    // a living sway, and the lean toward a substance held over it
    const r = rig.current
    if (r) {
      const sway = reduced ? 0 : 0.012
      r.rotation.z = sway * Math.sin(l.t * 0.45) - l.lean
      r.rotation.x = sway * 0.6 * Math.sin(l.t * 0.33 + 1)
    }

    // the substances
    b.sim.step(simDt * timeScale)
    if (interactive) gateView.clock = b.sim.t
    const mm = b.motes.instanceMatrix.array as Float32Array
    const mc = b.motes.instanceColor!.array as Float32Array
    const motion = b.motes.geometry.getAttribute('aMotion') as THREE.InstancedBufferAttribute
    const mv = motion.array as Float32Array
    const kinds = b.sim.kinds
    const kindCol = kindColors(kinds)
    for (let i = 0; i < b.capacity; i++) {
      const o = i * 16, c = i * 3
      const sz = b.sim.size[i] * MOTE * l.moteFade
      mm[o] = sz
      mm[o + 5] = sz
      mm[o + 10] = sz
      mm[o + 12] = b.sim.pos[c]
      mm[o + 13] = b.sim.pos[c + 1]
      mm[o + 14] = b.sim.pos[c + 2]
      const kc = kindCol[b.sim.kind[i]] ?? COL.setScalar(0)
      const gl = b.sim.glow[i] * l.moteFade
      mc[c] = kc.r * gl
      mc[c + 1] = kc.g * gl
      mc[c + 2] = kc.b * gl
      const q4 = i * 4
      mv[q4] = b.sim.vel[c]
      mv[q4 + 1] = b.sim.vel[c + 1]
      mv[q4 + 2] = b.sim.vel[c + 2]
      mv[q4 + 3] = b.sim.arrived[i]
    }
    b.motes.instanceMatrix.needsUpdate = true
    b.motes.instanceColor!.needsUpdate = true
    motion.needsUpdate = true

    // the sites, each in the form of its kind
    const sites = b.v.sites
    for (let s = 0; s < sites.length; s++) {
      const k = b.sim.siteKind[s]
      const beh = k >= 0 ? kinds[k] : null
      const form = beh ? beh.transport.sites : 'anywhere'
      for (const f of SITE_FORMS) if (f !== form || l.siteAlpha < 0.005) b.forms[f].setMatrixAt(s, ZERO)
      if (form !== 'pumps' || l.siteAlpha < 0.005) b.pumpGlow.setMatrixAt(s, ZERO)
      if (form === 'anywhere' || l.siteAlpha < 0.005) continue
      const pulse = b.sim.sitePulse[s], act = b.sim.siteAct[s]
      const sc = SITE_SCALE[form] * (0.85 + 0.15 * l.siteAlpha) * (1 + 0.3 * pulse + 0.12 * act)
      const kc = kindCol[k]
      const bright = 0.62 + 0.5 * act + 0.55 * pulse
      b.forms[form].setMatrixAt(s, M4.compose(sites[s].mid, b.siteQ[s], S.setScalar(sc)))
      b.forms[form].setColorAt(s, COL.setRGB(kc.r * bright, kc.g * bright, kc.b * bright))
      if (form === 'pumps') {
        // the pump's beat: a soft glow that swells and fades with each stroke
        const g = l.siteAlpha * (0.18 + 0.55 * pulse)
        b.pumpGlow.setMatrixAt(s, M4.compose(sites[s].mid, b.siteQ[s], S.setScalar(sc * (1.5 + 0.9 * pulse))))
        b.pumpGlow.setColorAt(s, COL.setRGB(kc.r * g, kc.g * g, kc.b * g))
      }
    }
    b.siteMat.opacity = Math.min(1, l.siteAlpha * 1.15)
    for (const im of [b.forms.transporters, b.forms.pumps, b.forms.dedicated, b.pumpGlow]) {
      im.instanceMatrix.needsUpdate = true
      if (im.instanceColor) im.instanceColor.needsUpdate = true
    }

    // keep the villus in the part of the screen the header and the panel leave free (interactive
    // gate only; a journey is framed by its own camera). Measured once the camera has landed.
    const rt = root.current
    if (rt) {
      const f = fit.current
      if (!f.ready) {
        f.pos.copy(at)
        f.scale = 1
        f.ready = true
        rt.position.copy(at)
      }
      if (interactive && gateView.free.ok && !isFlying()) placeToFit(state.camera, at, size, f)
      else if (!interactive) {
        f.pos.copy(at)
        f.scale = 1
      }
      const k = reduced ? 1 : 1 - Math.exp(-DAMPING.settle * dt)
      rt.position.lerp(f.pos, k)
      rt.scale.setScalar(rt.scale.x + (f.scale - rt.scale.x) * k)
      backdrop.current?.position.copy(rt.position)
    }

    // tell the overlay where the villus is on screen (for the drop and the keyboard path)
    if (interactive && r) {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
      for (const p of PROBES) {
        r.localToWorld(V.copy(p)).project(state.camera)
        const x = size.left + (V.x * 0.5 + 0.5) * size.width
        const y = size.top + (-V.y * 0.5 + 0.5) * size.height
        x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y)
      }
      const t = gateView.target
      t.cx = (x0 + x1) / 2
      t.cy = (y0 + y1) / 2
      t.rx = (x1 - x0) / 2
      t.ry = (y1 - y0) / 2
      t.ok = Number.isFinite(t.cx) && V.z < 1
    }
  })

  const flowCount = (high: number) => Math.round(high * (low ? LOW_QUALITY.particleCount : 1) * (reduced ? REDUCED_MOTION.particleCount : 1))
  const tourTime = mode.kind === 'journey'
  return (
    <>
    {/* the backdrop follows the villus but keeps its size, so it always fills the view */}
    <group ref={backdrop} position={at}>
      <primitive object={built.halo} />
      <primitive object={built.neighbours} />
    </group>
    <group ref={root}>
      <group ref={rig}>
        <mesh geometry={built.v.outer} material={built.mats.outer.material} />
        <mesh geometry={built.v.inner} material={built.mats.inner.material} />
        <mesh geometry={built.v.band} material={built.mats.band.material} />
        <mesh geometry={built.v.vessels} material={built.mats.vessels.material} />
        <primitive object={built.nuclei} />
        <primitive object={built.fringe} />
        <ParticleFlow
          key={`f${low}${reduced}`}
          segs={built.v.fetalFlow}
          count={flowCount(110)}
          size={0.014}
          speed={FETAL_SPEED * (reduced ? REDUCED_MOTION.particleSpeed * 0.6 : 1)}
          geometry="disc"
          prewarm
          fadeIn
          emissive={0.3}
          tourTime={tourTime}
        />
        <ParticleFlow
          key={`m${low}${reduced}`}
          segs={built.v.maternalFlow}
          count={flowCount(220)}
          size={0.013}
          speed={0.34 * (reduced ? REDUCED_MOTION.particleSpeed * 0.5 : 1)}
          geometry="disc"
          prewarm
          fadeIn
          emissive={0.12}
          tourTime={tourTime}
        />
        <primitive object={built.pumpGlow} />
        <primitive object={built.forms.transporters} />
        <primitive object={built.forms.pumps} />
        <primitive object={built.forms.dedicated} />
        <primitive object={built.motes} />
      </group>
    </group>
    </>
  )
}

// colours of the shown kinds, parsed once per substance (no per-frame parsing or allocation)
const colorCache = new Map<string, THREE.Color>()
const colorOf = (b: Behaviour) => {
  let c = colorCache.get(b.color)
  if (!c) colorCache.set(b.color, (c = new THREE.Color(b.color)))
  return c
}
let lastKinds: Behaviour[] | null = null
let lastCols: THREE.Color[] = []
function kindColors(kinds: Behaviour[]) {
  if (kinds !== lastKinds) {
    lastKinds = kinds
    lastCols = kinds.map(colorOf)
  }
  return lastCols
}

// --- fitting the close-up into the free part of the screen ---------------------------------------
/** what must stay visible: the villus from its lower body to just above its tip, and its streams */
const BOX = { x0: -0.6, x1: 0.6, y0: 0.2 - VILLUS.CENTER, y1: VILLUS.H - VILLUS.CENTER + 0.08 }
const BOX_C = new THREE.Vector3((BOX.x0 + BOX.x1) / 2, (BOX.y0 + BOX.y1) / 2, 0)
const CORNERS = [
  new THREE.Vector3(BOX.x0, BOX.y0, 0),
  new THREE.Vector3(BOX.x1, BOX.y0, 0),
  new THREE.Vector3(BOX.x0, BOX.y1, 0),
  new THREE.Vector3(BOX.x1, BOX.y1, 0),
]
const SCREEN = { left: 0, right: 0, top: 0, bottom: 0 }
const VIEW = new THREE.Vector3(), RAY_DIR = new THREE.Vector3()

/**
 * Where to put the close-up for this camera and viewport (allocation-free): projects the region of
 * interest as authored (at `at`, scale 1), asks fitBox() for a scale and a screen centre, and
 * unprojects that centre at the villus's depth.
 */
function placeToFit(camera: THREE.Camera, at: THREE.Vector3, size: { width: number; height: number; left: number; top: number }, out: { pos: THREE.Vector3; scale: number }) {
  SCREEN.left = SCREEN.top = Infinity
  SCREEN.right = SCREEN.bottom = -Infinity
  for (const c of CORNERS) {
    V.copy(c).add(at).project(camera)
    const x = size.left + (V.x * 0.5 + 0.5) * size.width
    const y = size.top + (-V.y * 0.5 + 0.5) * size.height
    SCREEN.left = Math.min(SCREEN.left, x)
    SCREEN.right = Math.max(SCREEN.right, x)
    SCREEN.top = Math.min(SCREEN.top, y)
    SCREEN.bottom = Math.max(SCREEN.bottom, y)
  }
  const r = fitBox(SCREEN, gateView.free)
  if (!r.moved) {
    out.pos.copy(at)
    out.scale = 1
    return
  }
  // the box centre lands on (cx, cy), at the same depth as the villus
  camera.getWorldDirection(VIEW)
  const depth = W.copy(at).sub(camera.position).dot(VIEW)
  V.set(((r.cx - size.left) / size.width) * 2 - 1, -((r.cy - size.top) / size.height) * 2 + 1, 0.5).unproject(camera)
  RAY_DIR.copy(V).sub(camera.position).normalize()
  const t = depth / Math.max(1e-4, RAY_DIR.dot(VIEW))
  out.pos.copy(camera.position).addScaledVector(RAY_DIR, t).addScaledVector(BOX_C, -r.scale)
  out.scale = r.scale
}

