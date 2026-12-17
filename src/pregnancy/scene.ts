/**
 * The pregnancy parts as plain three.js objects, built once per quality tier and driven by one
 * update per frame (PregnancyAnatomy.tsx). Everything week-dependent is recomputed from the scene
 * week only when it changes, in place: no allocations per frame.
 */
import * as THREE from 'three'
import { applyOpacity } from '../core/materials'
import { useApp } from '../core/store'
import { SUBSTANCE_INFO } from '../shared/substances'
import { PREGNANCY_PART_IDS, type PregnancyPartId } from '../shared/types'
import { activeStep } from '../tours'
import { partVisual } from '../scene/visual'
import { DURATION } from '../design/tokens'
import { prefersReducedMotion } from '../design/motion'
import { microAnchors } from '../micro/common'
import { displace } from './field'
import { fetusMeshes } from './fetus/client'
import type { FetusStageMesh, MeshQuality } from './fetus/mesher'
import { MOTION_IDS } from './fetus/skeleton'
import { FETUS_STAGES } from './fetus/stages'
import { pregnancyFx } from './fx'
import { normalsInPlace, Tube } from './geometry'
import { fetusOpacityMode, type FetusOpacityMode } from './opacity'
import { live, syncLive } from './live'
import { lerp } from './math'
import {
  createArteryMaterial,
  createBoneMaterial,
  createCordMaterial,
  createDiaphragmMaterial,
  createDiscMaterial,
  createFetusMaterial,
  createPlacentaMaterial,
  createSacMaterial,
  createUterusMaterial,
  type FetusUniforms,
} from './materials'
import {
  ARTERY_CONTROLS,
  arteryControls,
  arteryRadius,
  CORD_CONTROLS,
  cordControls,
  cordRadius,
  fetusPartWorld,
  fetusPivotLocal,
  fetusPose,
  fetusToWorld,
  newFetusPose,
  newPlacentaFrame,
  PLACENTA_DIR,
  placentaFrame,
  sacAt,
  stageSkeleton,
} from './pose'
import { DIAPHRAGM_ANCHOR, diaphragmGeometry, PELVIS_ANCHOR, pelvisGeometry, SPINE_ANCHOR, spineInstances } from './skeletal'
import { eggPoint } from './uterus'

/** Base opacity of each part when nothing asks otherwise (partVisual's `base`). */
const BASE: Record<PregnancyPartId, number> = {
  uterus: 1,
  placenta: 1,
  cord: 1,
  fetus: 1,
  uterineArteries: 1,
  diaphragm: 1,
  spine: 0.85,
  pelvis: 0.7,
}

/** Label colours (dot and leader) of the parts. */
export const PART_COLORS: Record<PregnancyPartId, string> = {
  uterus: '#ec9e9a',
  placenta: '#8e5a9e',
  cord: '#c9d3ee',
  fetus: '#e8743b',
  uterineArteries: '#ff4436',
  diaphragm: '#d9827e',
  spine: '#eadfcd',
  pelvis: '#eadfcd',
}

interface PartState {
  /** where the opacity is heading (partVisual), and where it is */
  target: number
  opacity: number
  highlight: number
  materials: THREE.Material[]
  objects: THREE.Object3D[]
  /** materials drawn see-through by design (opacity multiplies their alpha) */
  translucent: boolean
}

const PLACENTA_RINGS = 10
const PLACENTA_SECTORS = 44

function placentaGeometry() {
  const nr = PLACENTA_RINGS, na = PLACENTA_SECTORS
  const nv = 2 * (nr + 1) * (na + 1)
  const g = new THREE.BufferGeometry()
  const polar = new Float32Array(nv * 3)
  const idx: number[] = []
  for (let side = 0; side < 2; side++)
    for (let r = 0; r <= nr; r++)
      for (let a = 0; a <= na; a++) {
        const k = side * (nr + 1) * (na + 1) + r * (na + 1) + a
        polar.set([r / nr, a / na, side], k * 3)
      }
  for (let side = 0; side < 2; side++)
    for (let r = 0; r < nr; r++)
      for (let a = 0; a < na; a++) {
        const o = side * (nr + 1) * (na + 1)
        const p = o + r * (na + 1) + a, q = p + na + 1
        if (side === 1) idx.push(p, q, p + 1, p + 1, q, q + 1)
        else idx.push(p, p + 1, q, p + 1, q + 1, q)
      }
  g.setIndex(idx)
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage))
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage))
  g.setAttribute('aPolar', new THREE.BufferAttribute(polar, 3))
  return g
}

export interface PregnancyScene {
  root: THREE.Group
  frame(time: number, dt: number, camera: THREE.Camera): void
  /** registers the label anchors (on mount) */
  attach(): void
  /** removes them (on unmount) */
  detach(): void
  dispose(): void
}

export function buildPregnancyScene(quality: MeshQuality): PregnancyScene {
  const high = quality === 'high'
  const root = new THREE.Group()
  root.name = 'pregnancy'
  const disposables: { dispose(): void }[] = []
  const track = <T extends { dispose(): void }>(x: T) => {
    disposables.push(x)
    return x
  }
  const F = live.fieldUniforms

  // --- uterus: inside of the cavity first, then the outer wall ---------------------------------
  const eggGeo = track(new THREE.IcosahedronGeometry(1, high ? 22 : 11))
  const uterusIn = track(createUterusMaterial(F, true, high))
  const uterusOut = track(createUterusMaterial(F, false, high))
  const uterusInMesh = new THREE.Mesh(eggGeo, uterusIn)
  const uterusOutMesh = new THREE.Mesh(eggGeo, uterusOut)
  uterusInMesh.renderOrder = 4
  uterusOutMesh.renderOrder = 7
  const sacMat = track(createSacMaterial())
  const sac = new THREE.Mesh(track(new THREE.SphereGeometry(1, high ? 40 : 20, high ? 28 : 14)), sacMat)
  sac.renderOrder = 5

  // --- placenta, cord, arteries ----------------------------------------------------------------
  const placentaGeo = track(placentaGeometry())
  const placentaMat = track(createPlacentaMaterial())
  const placenta = new THREE.Mesh(placentaGeo, placentaMat)
  placenta.renderOrder = 3
  const cordTube = new Tube(high ? 180 : 90, high ? 14 : 8)
  track(cordTube.geometry)
  const cordMat = track(createCordMaterial())
  const cord = new THREE.Mesh(cordTube.geometry, cordMat)
  cord.renderOrder = 6
  const arteryMat = track(createArteryMaterial())
  const arteryTubes = [new Tube(high ? 140 : 70, high ? 10 : 6), new Tube(high ? 140 : 70, high ? 10 : 6)]
  const arteries = arteryTubes.map((t) => {
    track(t.geometry)
    return new THREE.Mesh(t.geometry, arteryMat)
  })

  // --- the baby ---------------------------------------------------------------------------------
  const fetusMat = track(createFetusMaterial({ detailed: high }))
  const fu = fetusMat.userData.uniforms as FetusUniforms
  // depth pre-pass twin: when a step holds the baby translucent, only its nearest surface is blended
  const fetusDepthMat = track(createFetusMaterial({ uniforms: fu, depthOnly: true }))
  let fetusDepth: THREE.Mesh | null = null
  let fetusMode: FetusOpacityMode = 'opaque'
  // where the current fade of the baby began, and the goal it heads for (transient animation state)
  let fadeFrom = 0
  let fadeGoal = -1
  let fetus: THREE.Mesh | null = null
  let fetusFade = 0
  let shownA = -1, shownB = -1

  // --- diaphragm, spine, pelvis ------------------------------------------------------------------
  const diaphragmMat = track(createDiaphragmMaterial(F))
  const diaphragm = new THREE.Mesh(track(diaphragmGeometry(high ? 14 : 8, high ? 72 : 36)), diaphragmMat)
  diaphragm.renderOrder = 3
  const sp = spineInstances(high ? 16 : 8)
  track(sp.vertebra)
  track(sp.disc)
  const boneMat = track(createBoneMaterial('spine'))
  const discMat = track(createDiscMaterial())
  const vertebrae = new THREE.InstancedMesh(sp.vertebra, boneMat, sp.vertebraMatrices.length)
  sp.vertebraMatrices.forEach((m, i) => vertebrae.setMatrixAt(i, m))
  const discs = new THREE.InstancedMesh(sp.disc, discMat, sp.discMatrices.length)
  sp.discMatrices.forEach((m, i) => discs.setMatrixAt(i, m))
  const pelvisMat = track(createBoneMaterial('pelvis'))
  const pelvis = new THREE.Mesh(track(pelvisGeometry(high ? 18 : 10)), pelvisMat)

  for (const o of [uterusInMesh, uterusOutMesh, sac, placenta, cord, ...arteries, diaphragm, vertebrae, discs, pelvis]) {
    o.frustumCulled = o === vertebrae || o === discs || o === pelvis
    o.raycast = () => null
    root.add(o)
  }

  const parts: Record<PregnancyPartId, PartState> = {
    uterus: { target: 0, opacity: 0, highlight: 0, materials: [uterusIn, uterusOut, sacMat], objects: [uterusInMesh, uterusOutMesh, sac], translucent: true },
    placenta: { target: 0, opacity: 0, highlight: 0, materials: [placentaMat], objects: [placenta], translucent: true },
    cord: { target: 0, opacity: 0, highlight: 0, materials: [cordMat], objects: [cord], translucent: true },
    fetus: { target: 0, opacity: 0, highlight: 0, materials: [fetusMat], objects: [], translucent: false },
    uterineArteries: { target: 0, opacity: 0, highlight: 0, materials: [arteryMat], objects: arteries, translucent: false },
    diaphragm: { target: 0, opacity: 0, highlight: 0, materials: [diaphragmMat], objects: [diaphragm], translucent: true },
    spine: { target: 0, opacity: 0, highlight: 0, materials: [boneMat, discMat], objects: [vertebrae, discs], translucent: false },
    pelvis: { target: 0, opacity: 0, highlight: 0, materials: [pelvisMat], objects: [pelvis], translucent: false },
  }

  // --- labels: anchors updated in place when the week changes -----------------------------------
  const anchors = Object.fromEntries(PREGNANCY_PART_IDS.map((id) => [id, new THREE.Vector3()])) as Record<PregnancyPartId, THREE.Vector3>
  anchors.spine.set(...SPINE_ANCHOR)
  anchors.pelvis.set(...PELVIS_ANCHOR)

  // --- per-week scratch (allocated once) --------------------------------------------------------
  const pose = newFetusPose()
  const pf = newPlacentaFrame()
  const cordCtrl = new Float32Array(CORD_CONTROLS * 3)
  const artCtrl = [new Float32Array(ARTERY_CONTROLS * 3), new Float32Array(ARTERY_CONTROLS * 3)]
  const sacC = new Float32Array(3)
  const tmp = new Float32Array(3)
  const e1 = new Float32Array(3), e2 = new Float32Array(3)
  const headUp = new Float32Array([0, 1, 0])
  let cordR = 0.03, artR = 0.03
  let version = -1

  function updatePlacenta() {
    const u = live.field.uterus
    placentaFrame(live.week, pf, u)
    const pos = placentaGeo.attributes.position.array as Float32Array
    const [sx, sy, sz] = PLACENTA_DIR
    // two directions across the site, in egg coordinates
    const ax = Math.abs(sy) < 0.9 ? [0, 1, 0] : [1, 0, 0]
    e1[0] = sy * ax[2] - sz * ax[1]
    e1[1] = sz * ax[0] - sx * ax[2]
    e1[2] = sx * ax[1] - sy * ax[0]
    let l = Math.hypot(e1[0], e1[1], e1[2])
    e1[0] /= l
    e1[1] /= l
    e1[2] /= l
    e2[0] = sy * e1[2] - sz * e1[1]
    e2[1] = sz * e1[0] - sx * e1[2]
    e2[2] = sx * e1[1] - sy * e1[0]
    // angular size: the placenta's radius over the uterus's mean radius
    const meanR = (u.rx + (u.rTop + u.rBot) / 2 + u.rz) / 3
    const alpha = Math.min(1.25, pf.radius / meanR)
    const nr = PLACENTA_RINGS, na = PLACENTA_SECTORS
    for (let side = 0; side < 2; side++)
      for (let r = 0; r <= nr; r++)
        for (let a = 0; a <= na; a++) {
          const rho = r / nr, phi = (a / na) * Math.PI * 2
          const th = rho * alpha
          const c = Math.cos(phi) * Math.sin(th), s = Math.sin(phi) * Math.sin(th), k = Math.cos(th)
          let qx = sx * k + e1[0] * c + e2[0] * s, qy = sy * k + e1[1] * c + e2[1] * s, qz = sz * k + e1[2] * c + e2[2] * s
          l = Math.hypot(qx, qy, qz)
          qx /= l
          qy /= l
          qz /= l
          // on the inner surface of the wall; the fetal side bulges into the cavity like a lens
          const lens = side === 1 ? pf.thickness * (Math.sqrt(Math.max(0, 1 - rho ** 4)) + 0.3 * Math.exp(-((rho / 0.09) ** 2))) : 0
          eggPoint(u, qx, qy, qz, tmp, u.wall + lens)
          const o = (side * (nr + 1) * (na + 1) + r * (na + 1) + a) * 3
          pos[o] = tmp[0]
          pos[o + 1] = tmp[1]
          pos[o + 2] = tmp[2]
        }
    normalsInPlace(placentaGeo)
    placentaGeo.attributes.position.needsUpdate = true
    placentaGeo.computeBoundingSphere()
    anchors.placenta.set(pf.center[0], pf.center[1], pf.center[2])
  }

  // a soft rope: three strands winding about 1.5 turns per 10 cm (drawn, not measured)
  const cordCoil = { amp: 0.1, rate: 1.5 }
  const cordRadiusFn = (u: number) => cordR * (u < 0.04 ? 1.25 - u * 6 : 1) * (u > 0.97 ? 0.85 : 1)
  const arteryRadiusFn = (u: number) => artR * (1.15 - 0.45 * u) * (u > 0.94 ? Math.max(0.15, (1 - u) / 0.06) : 1)

  function updateWeek() {
    const w = live.week
    const u = live.field.uterus
    fetusPose(w, pose, u)
    updatePlacenta()
    cordR = cordRadius(w)
    cordControls(w, cordCtrl)
    cordTube.update(cordCtrl, CORD_CONTROLS, cordRadiusFn, cordCoil)
    anchors.cord.set(cordCtrl[6], cordCtrl[7], cordCtrl[8])
    artR = arteryRadius(w)
    for (const side of [0, 1]) {
      arteryControls(w, side ? 1 : -1, artCtrl[side])
      arteryTubes[side].update(artCtrl[side], ARTERY_CONTROLS, arteryRadiusFn)
    }
    anchors.uterineArteries.set(artCtrl[1][12], artCtrl[1][13], artCtrl[1][14])
    // the early sac
    const sacInfo = sacAt(w, sacC, u)
    sac.position.set(sacC[0], sacC[1], sacC[2])
    sac.scale.setScalar(Math.max(1e-3, sacInfo.r))
    sacMat.userData.uniforms.uFade.value = sacInfo.fade
    sac.visible = sacInfo.fade > 0.01
    // label anchors
    eggPoint(u, 0.4, 0.45, 0.8, tmp)
    anchors.uterus.set(tmp[0], tmp[1], tmp[2])
    fetusPartWorld(pose, 'brain', tmp)
    anchors.fetus.set(tmp[0], tmp[1], tmp[2])
    displace(live.field, DIAPHRAGM_ANCHOR[0], DIAPHRAGM_ANCHOR[1], DIAPHRAGM_ANCHOR[2], anchors.diaphragm, false)
    // the baby's look follows its stages
    const A = FETUS_STAGES[pose.a].look, B = FETUS_STAGES[pose.b].look
    fu.uTone.value = lerp(A.tone, B.tone, pose.t)
    fu.uGlow.value = lerp(A.glow, B.glow, pose.t)
    fu.uTrans.value = lerp(A.translucency, B.translucency, pose.t)
    fu.uEyeAmt.value = lerp(A.lids, B.lids, pose.t)
    for (let i = 0; i < MOTION_IDS.length; i++) {
      fetusPivotLocal(pose, MOTION_IDS[i], tmp)
      fu.uPivot.value[i].set(tmp[0], tmp[1], tmp[2])
      const aa = stageSkeleton(pose.a).axes[MOTION_IDS[i]], bb = stageSkeleton(pose.b).axes[MOTION_IDS[i]]
      fu.uAxis.value[i].set(lerp(aa[0], bb[0], pose.t), lerp(aa[1], bb[1], pose.t), lerp(aa[2], bb[2], pose.t)).normalize()
    }
  }

  /** Puts the stages around the scene week into the fetus mesh (two blend slots). */
  function updateFetusMesh(): boolean {
    const m = fetusMeshes(quality, live.week)
    if (!m.template) return false
    if (!fetus) {
      const t = m.template
      const g = new THREE.BufferGeometry()
      const nv = t.positions.length / 3
      g.setIndex(new THREE.BufferAttribute(t.index, 1))
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3))
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3))
      g.setAttribute('aPosB', new THREE.BufferAttribute(new Float32Array(nv * 3), 3))
      g.setAttribute('aNorB', new THREE.BufferAttribute(new Float32Array(nv * 3), 3))
      const m0 = new Float32Array(nv * 4), m1 = new Float32Array(nv * 4)
      for (let v = 0; v < nv; v++)
        for (let c = 0; c < 4; c++) {
          m0[v * 4 + c] = t.motion[v * 8 + c]
          m1[v * 4 + c] = t.motion[v * 8 + 4 + c]
        }
      g.setAttribute('aMotion0', new THREE.BufferAttribute(m0, 4))
      g.setAttribute('aMotion1', new THREE.BufferAttribute(m1, 4))
      g.setAttribute('aThin', new THREE.BufferAttribute(t.thin, 1))
      g.setAttribute('aAo', new THREE.BufferAttribute(new Float32Array(nv), 1))
      g.setAttribute('aAoB', new THREE.BufferAttribute(new Float32Array(nv), 1))
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.2)
      fetus = new THREE.Mesh(g, fetusMat)
      fetus.name = 'fetus'
      fetus.frustumCulled = false
      fetus.raycast = () => null
      fetus.visible = false
      fetus.renderOrder = 2
      track(g)
      root.add(fetus)
      parts.fetus.objects.push(fetus)
      fetusDepth = new THREE.Mesh(g, fetusDepthMat)
      fetusDepth.frustumCulled = false
      fetusDepth.raycast = () => null
      // after the organs, placenta and inner wall behind the baby, before its own colour (5)
      fetusDepth.renderOrder = 4.5
      fetusDepth.visible = false
      fetus.add(fetusDepth)
    }
    // the nearest available stage stands in for one still being built
    const a: FetusStageMesh | undefined = m.stages[pose.a], b: FetusStageMesh | undefined = m.stages[pose.b]
    const sa = a ?? b, sb = b ?? a
    if (!sa || !sb) return false
    if (sa.week !== shownA || sb.week !== shownB) {
      const g = fetus.geometry
      ;(g.attributes.position.array as Float32Array).set(sa.positions)
      ;(g.attributes.normal.array as Float32Array).set(sa.normals)
      ;(g.attributes.aPosB.array as Float32Array).set(sb.positions)
      ;(g.attributes.aNorB.array as Float32Array).set(sb.normals)
      ;(g.attributes.aAo.array as Float32Array).set(sa.ao)
      ;(g.attributes.aAoB.array as Float32Array).set(sb.ao)
      for (const k of ['position', 'normal', 'aPosB', 'aNorB', 'aAo', 'aAoB']) g.attributes[k].needsUpdate = true
      shownA = sa.week
      shownB = sb.week
    }
    fu.uMix.value = sa.week === sb.week ? 0 : pose.t
    // closed eyes: inner, a middle point bowed down a little, outer; per eye
    const ha = stageSkeleton(sa.week).prims[4], hb = stageSkeleton(sb.week).prims[4]
    const up = headUp
    if (ha.kind === 'ell' && hb.kind === 'ell') for (let i = 0; i < 3; i++) up[i] = lerp(ha.ey[i], hb.ey[i], fu.uMix.value)
    for (let eye = 0; eye < 2; eye++) {
      const ea = sa.eyes, eb = sb.eyes, k = fu.uMix.value
      const inner = fu.uEyes.value[eye * 3], mid = fu.uEyes.value[eye * 3 + 1], outer = fu.uEyes.value[eye * 3 + 2]
      inner.set(lerp(ea[eye * 6], eb[eye * 6], k), lerp(ea[eye * 6 + 1], eb[eye * 6 + 1], k), lerp(ea[eye * 6 + 2], eb[eye * 6 + 2], k))
      outer.set(lerp(ea[eye * 6 + 3], eb[eye * 6 + 3], k), lerp(ea[eye * 6 + 4], eb[eye * 6 + 4], k), lerp(ea[eye * 6 + 5], eb[eye * 6 + 5], k))
      const len = inner.distanceTo(outer)
      mid.copy(inner).add(outer).multiplyScalar(0.5)
      mid.x -= up[0] * len * 0.1
      mid.y -= up[1] * len * 0.1
      mid.z -= up[2] * len * 0.1
    }
    fu.uEyeW.value = 0.0065
    fetus.position.set(pose.center[0], pose.center[1], pose.center[2])
    fetus.quaternion.set(pose.quat[0], pose.quat[1], pose.quat[2], pose.quat[3])
    fetus.scale.setScalar(pose.length)
    return true
  }

  function setFetusMode(mode: typeof fetusMode) {
    if (mode === fetusMode || !fetus) return
    fetusMode = mode
    fetusMat.alphaHash = mode === 'dissolve'
    fetusMat.transparent = mode === 'glass'
    fetusMat.depthWrite = mode !== 'glass'
    fetus.renderOrder = mode === 'glass' ? 5 : 2
    fetusMat.needsUpdate = true
  }

  let kickEnv = 0
  let focusAmt = 0
  const focusColor = new THREE.Color()

  const keyWorld = new THREE.Vector3(3, 6, 8).normalize()

  function frame(time: number, dt: number, camera: THREE.Camera) {
    // the key light (Scene.tsx's main directional light) in view space, for the baby's warm terminator
    fu.uKeyDir.value.copy(keyWorld).transformDirection(camera.matrixWorldInverse)
    if (syncLive() || version !== live.version) {
      version = live.version
      if (live.active) updateWeek()
    }
    const s = useApp.getState()
    const step = activeStep()
    const k = 1 - Math.exp(-dt / (DURATION.gentle / 3))
    // reduced motion: no loops (glow pulses, breathing, drifting fibres) - everything holds still
    const calm = prefersReducedMotion()
    const t = calm ? 0 : time
    // look of each part (partVisual: step, preset, explore)
    for (const id of PREGNANCY_PART_IDS) {
      const st = parts[id]
      const v = partVisual(id, BASE[id], s, step)
      // partVisual hides the pregnancy itself while week content is paused; diaphragm, spine and pelvis stay
      st.target = v.visible && live.drawn ? v.opacity : 0
      st.opacity += (st.target - st.opacity) * k
      st.highlight += (v.highlight - st.highlight) * k
      const shown = st.opacity > 0.01
      for (const o of st.objects) o.visible = shown && (o !== sac || sacMat.userData.uniforms.uFade.value > 0.01)
      for (const m of st.materials) {
        const u = m.userData.uniforms
        if (u?.uHighlight) u.uHighlight.value = st.highlight
        if (u?.uTime) u.uTime.value = t
        if (st.translucent || m === fetusMat) m.opacity = st.opacity
        else applyOpacity(m, st.opacity)
      }
    }
    if (!live.active) {
      if (fetus) fetus.visible = false
      return
    }

    // the baby: appears softly once its mesh is ready
    const ready = updateFetusMesh()
    if (fetus) {
      fetusFade = ready ? Math.min(1, fetusFade + dt / DURATION.gentle) : 0
      const o = parts.fetus.opacity * fetusFade
      fetus.visible = o > 0.01
      // opaque; glass (blended over a depth pre-pass) when held or fading between partial
      // opacities; a dissolve only when appearing from or vanishing to nothing (opacity.ts)
      const goal = ready ? parts.fetus.target : 0
      if (Math.abs(goal - fadeGoal) > 0.01) {
        fadeFrom = o
        fadeGoal = goal
      }
      setFetusMode(fetusOpacityMode(o, goal, fadeFrom))
      fetusMat.opacity = o
      if (fetusDepth) fetusDepth.visible = fetusMode === 'glass'
    }

    // gentle life (none with reduced motion): breathing, small drifts of head, hands and feet
    const A = fu.uAngle.value
    if (calm) A.fill(0)
    else {
      A[0] = 0.05 * Math.sin(t * 0.55) + 0.025 * Math.sin(t * 0.21 + 1.3)
      A[1] = 0.06 * Math.sin(t * 0.43 + 0.4)
      A[2] = 0.05 * Math.sin(t * 0.37 + 2.1)
      // fetal breathing movements come in short spells
      A[3] = 0.018 * (0.5 + 0.5 * Math.sin(t * 2.4)) * Math.max(0, Math.sin(t * 0.25))
      A[4] = 0.04 * Math.sin(t * 0.31 + 0.9)
      A[5] = 0.035 * Math.sin(t * 0.29 + 2.6)
      A[6] = 0.05 * Math.sin(t * 0.35 + 1.7)
      A[7] = 0.04 * Math.sin(t * 0.33 + 0.2)
    }
    // a kick (anatomy:kick): the leg straightens and the wall lifts where the foot lands
    kickEnv += (pregnancyFx.kick - kickEnv) * (1 - Math.exp(-dt * 18))
    if (kickEnv > 0.001) {
      const leg = pregnancyFx.kickSide > 0 ? 4 : 5
      A[leg] += -0.45 * kickEnv
      A[leg + 2] += -0.9 * kickEnv
      const foot = stageSkeleton(pose.a).prims[pregnancyFx.kickSide > 0 ? 15 : 18]
      const footB = stageSkeleton(pose.b).prims[pregnancyFx.kickSide > 0 ? 15 : 18]
      if (foot.kind === 'ell' && footB.kind === 'ell') fetusToWorld(pose, foot.c, footB.c, tmp)
      uterusOut.userData.uniforms.uKick.value.set(tmp[0], tmp[1], tmp[2], 0.06 * kickEnv)
      uterusIn.userData.uniforms.uKick.value.set(tmp[0], tmp[1], tmp[2], 0.06 * kickEnv)
    } else {
      uterusOut.userData.uniforms.uKick.value.w = 0
      uterusIn.userData.uniforms.uKick.value.w = 0
    }
    // a part being built lights up (anatomy:babyFocus)
    focusAmt += ((pregnancyFx.focus ? pregnancyFx.focusTarget : 0) - focusAmt) * k
    fu.uFocusAmt.value = focusAmt * 0.9
    if (pregnancyFx.focus) {
      const pa = stageSkeleton(pose.a).parts[pregnancyFx.focus], pb = stageSkeleton(pose.b).parts[pregnancyFx.focus]
      fu.uFocus.value.set(lerp(pa[0], pb[0], pose.t), lerp(pa[1], pb[1], pose.t), lerp(pa[2], pb[2], pose.t), 0.2)
      focusColor.set(pregnancyFx.focusSubstance ? SUBSTANCE_INFO[pregnancyFx.focusSubstance].color : pregnancyFx.focusColor)
      fu.uFocusColor.value.copy(focusColor)
    }
  }

  return {
    root,
    frame,
    attach() {
      for (const id of PREGNANCY_PART_IDS) microAnchors.set(id, anchors[id])
    },
    detach() {
      for (const id of PREGNANCY_PART_IDS) if (microAnchors.get(id) === anchors[id]) microAnchors.delete(id)
    },
    dispose() {
      for (const d of disposables) d.dispose()
      vertebrae.dispose()
      discs.dispose()
    },
  }
}
