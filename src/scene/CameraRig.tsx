import { CameraControls, CameraControlsImpl } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { organSphere } from '../core/anatomy'
import {
  body,
  bodyClearance,
  cam,
  fitDistance,
  flyTo,
  focusOn,
  HOME,
  isFlying,
  portraitDistanceScale,
  setBodyBox,
  stepFlight,
  takeControl,
  useCameraControl,
} from '../core/camera'
import { fx } from '../core/fx'
import { labelLayout } from '../core/labels'
import { loadModel } from '../core/model'
import { useApp } from '../core/store'
import { prefersReducedMotion } from '../design/motion'
import { DAMPING } from '../design/tokens'
import { GATE_TOUR_ID } from '../gate'
import { fetusBounds } from '../pregnancy/layout'
import { getSceneMode, getSceneWeek } from '../shared/selectors'
import { ORGAN_BY_ID } from '../systems/registry'
import { activeStep } from '../tours'
import type { CameraSpec } from '../tours/types'
import { BODY_VIEW } from '../app/presets'
import { activePreset } from './visual'

const { ACTION } = CameraControlsImpl

/** a pointer that moves less than this (px) is a tap, not a turn */
const TAP_SLOP = 6
/** keyboard: one arrow press turns this far (rad); + and - zoom by this share of the distance */
const KEY_TURN = Math.PI / 12
const KEY_ZOOM = 0.15
/** a free camera's target may wander this share of the body's size beyond its box */
const PAN_MARGIN = 0.1
/** the guide's closest distance; a free camera also stays this share of the body's height away */
const MIN_DISTANCE = 0.25
const FREE_NEAR = 0.15
/** and this many of the baby's radii from the baby's middle */
const BABY_NEAR = 1.8
/** the body explorer's view on a landscape screen comes this much closer (the body fills the height) */
const LANDSCAPE_BODY = 0.72

/** Flies to a step's or preset's camera; false when its organ has no bounds yet (try again later). */
export function applyCameraSpec(spec: CameraSpec, scale = 1): boolean {
  const smooth = spec.smooth ?? 0.9
  if (typeof spec.target === 'string') {
    const s = organSphere(spec.target)
    if (!s) return false
    const dir = spec.dir ?? ORGAN_BY_ID[spec.target]?.view ?? [0.2, 0.1, 1]
    flyTo(s.center, dir, (spec.distance ?? fitDistance(s.radius)) * scale, smooth)
  } else {
    flyTo(spec.target, spec.dir ?? [0, 0, 1], (spec.distance ?? 3) * scale, smooth)
  }
  return true
}

/**
 * The one camera. Precedence (docs/BUILD_PLAN.md 5.1): the active tour step's camera, else the
 * scene preset of the flow, else (the body explorer) the whole body. Every flight is eased
 * (core/camera.ts); the view centre stays in the part of the screen that panels leave free.
 *
 * The guide is optional, in the body explorer as in the pregnancy: one finger turns the body, a pinch or the wheel zooms, two
 * fingers (or the right button) pan a little, arrows and + / - do the same from the keyboard. The
 * first real movement makes the camera the user's (`useCameraControl`, 'free'): flights stop and
 * no step or preset moves it until the user follows the guide again or starts a journey or card.
 * A free camera stays outside the body and keeps its target on it. The gate's camera is D's: it
 * keeps the old turn-and-pinch and is never handed to the user.
 */
export function CameraRig() {
  const ref = useRef<CameraControls>(null)
  const selected = useApp((s) => s.selected)
  const size = useThree((s) => s.size)

  useEffect(() => {
    const c = ref.current
    cam.controls = c
    if (c) {
      void c.setLookAt(HOME.position.x, HOME.position.y, HOME.position.z, HOME.target.x, HOME.target.y, HOME.target.z, false)
    }
    return () => {
      cam.controls = null
    }
  }, [])

  // the body's volume, once the model is in (the free camera stays outside it)
  useEffect(() => {
    let live = true
    void loadModel().then((nodes) => {
      const skin = nodes.body as THREE.Object3D | undefined
      if (!live || !skin) return
      skin.updateWorldMatrix(true, false)
      setBodyBox(new THREE.Box3().setFromObject(skin))
    })
    return () => {
      live = false
    }
  }, [])

  // turn, zoom and pan a little; the gate's camera (D's) keeps its own rules: turn and pinch, no
  // pan, and the guide never lets go of it
  const gateOpen = useApp((s) => s.tour.id === GATE_TOUR_ID)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    c.mouseButtons.right = gateOpen ? ACTION.NONE : ACTION.TRUCK
    c.touches.two = gateOpen ? ACTION.TOUCH_DOLLY : ACTION.TOUCH_DOLLY_TRUCK
    c.touches.three = ACTION.NONE
  }, [gateOpen])

  // a pointer that really moves on the scene (not a tap), the wheel, or the keyboard
  // makes the camera the user's
  const dom = useThree((s) => s.gl.domElement)
  useEffect(() => {
    let down: { id: number; x: number; y: number } | null = null
    const usable = () => !!ref.current?.enabled && useApp.getState().tour.id !== GATE_TOUR_ID
    const onDown = (e: PointerEvent) => {
      down = { id: e.pointerId, x: e.clientX, y: e.clientY }
    }
    const onMove = (e: PointerEvent) => {
      if (!down || !usable()) return
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > TAP_SLOP || e.pointerId !== down.id) {
        down = null
        takeControl()
      }
    }
    const onUp = () => {
      down = null
    }
    const onWheel = () => {
      if (usable()) takeControl()
    }
    const onKey = (e: KeyboardEvent) => {
      const c = ref.current
      const t = e.target as HTMLElement | null
      // a focused control keeps its own keys (the week ruler's arrows, a sheet's buttons)
      if (!c || !usable() || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      if (t && t !== document.body && t !== dom) return
      const turn = { ArrowLeft: [KEY_TURN, 0], ArrowRight: [-KEY_TURN, 0], ArrowUp: [0, KEY_TURN], ArrowDown: [0, -KEY_TURN] }[e.key]
      const zoom = e.key === '+' || e.key === '=' ? KEY_ZOOM : e.key === '-' || e.key === '_' ? -KEY_ZOOM : 0
      if (!turn && !zoom) return
      e.preventDefault()
      takeControl()
      if (turn) void c.rotate(turn[0], turn[1], true)
      else void c.dolly(c.distance * zoom, true)
    }
    dom.addEventListener('pointerdown', onDown)
    dom.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    window.addEventListener('keydown', onKey)
    return () => {
      dom.removeEventListener('pointerdown', onDown)
      dom.removeEventListener('wheel', onWheel)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('keydown', onKey)
    }
  }, [dom])

  // a free camera keeps its target on the body; the guide's targets are its own
  const control = useCameraControl((s) => s.control)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    if (control === 'free' && body.box) {
      const box = body.box.clone()
      box.expandByScalar(body.radii.y * 2 * PAN_MARGIN)
      c.setBoundary(box)
    } else {
      c.setBoundary()
      c.minDistance = MIN_DISTANCE
    }
  }, [control])

  // an organ the user picks (a tap in the body explorer, or where a step lets it be picked) is a
  // focus of their own: fly to it
  useEffect(() => {
    if (!selected || useApp.getState().tour.id === GATE_TOUR_ID) return
    const sphere = organSphere(selected)
    if (sphere) focusOn(sphere.center, sphere.radius)
  }, [selected])

  // the step's camera, else the preset's (the whole body in the explorer); flown again when either changes, when a step
  // restarts, or when the screen or its panels change the fit noticeably (not for every pixel a
  // sheet moves while it slides in)
  const applied = useRef<{ spec: CameraSpec | null; epoch: number; scale: number }>({ spec: null, epoch: -1, scale: 0 })
  useFrame(() => {
    const s = useApp.getState()
    if (!s.ready) return
    if (useCameraControl.getState().control === 'free') {
      // the guide lets go; following it again flies to its view
      applied.current.spec = null
      return
    }
    const spec = activeStep()?.camera ?? activePreset(s)?.camera ?? (s.flow.kind === 'explore' ? BODY_VIEW : null)
    const m = labelLayout.margins
    // the whole body on a landscape screen: its height is the limit, not the width, so come closer
    const wide = spec === BODY_VIEW && size.width > size.height ? LANDSCAPE_BODY : 1
    const scale = portraitDistanceScale(size.width, size.height, m.top + m.bottom) * wide
    const a = applied.current
    if (!spec || (spec === a.spec && s.tour.epoch === a.epoch && Math.abs(scale - a.scale) < 0.08)) return
    if (applyCameraSpec(spec, scale)) applied.current = { spec, epoch: s.tour.epoch, scale }
  })

  useFrame(stepFlight)

  // a free camera never goes inside the body: zooming stops at its surface (and never closer than a
  // part's size), and turning around a target inside the body eases the camera back out (no
  // allocation per frame)
  const look = useRef({ pos: new THREE.Vector3(), target: new THREE.Vector3(), dir: new THREE.Vector3() })
  const baby = useRef({ week: -1, center: new THREE.Vector3(), radius: 0 })
  useFrame(() => {
    const c = ref.current
    if (!c || !body.box || useCameraControl.getState().control !== 'free' || isFlying()) return
    const l = look.current
    c.getPosition(l.pos)
    c.getTarget(l.target)
    l.dir.subVectors(l.pos, l.target)
    if (l.dir.lengthSq() < 1e-12) return
    l.dir.normalize()
    let min = Math.max(body.radii.y * 2 * FREE_NEAR, bodyClearance(l.target, l.dir))
    // looking at the baby: stay outside the curled body too (B's bounds, read once per week)
    if (useApp.getState().flow.kind !== 'explore' && getSceneMode() === 'pregnancy') {
      const b = baby.current
      const week = getSceneWeek()
      if (week !== b.week) {
        const fb = fetusBounds(week)
        b.week = week
        b.center.set(fb.center[0], fb.center[1], fb.center[2])
        b.radius = fb.radius
      }
      if (l.target.distanceToSquared(b.center) < b.radius * b.radius) min = Math.max(min, b.radius * BABY_NEAR)
    }
    c.minDistance = min
    if (c.distance < min - 1e-3) void c.dollyTo(min, true)
  })

  // keep the visual centre in the part of the screen not covered by panels
  const offPx = useRef({ x: 0, y: 0 })
  useFrame((_, dt) => {
    const c = ref.current
    if (!c) return
    const m = labelLayout.margins
    const tx = (m.left - m.right) / 2
    const ty = (m.bottom - m.top) / 2
    const k = 1 - Math.exp(-dt * 4)
    offPx.current.x += (tx - offPx.current.x) * k
    offPx.current.y += (ty - offPx.current.y) * k
    const pc = c.camera as THREE.PerspectiveCamera
    const worldPerPx = (2 * c.distance * Math.tan(THREE.MathUtils.degToRad(pc.fov / 2))) / size.height
    // camera-controls treats +y focal offset as "screen down"
    void c.setFocalOffset(-offPx.current.x * worldPerPx, offPx.current.y * worldPerPx, 0, false)
  })

  // follow a moving tracker (bolus, particle) named by the active step, keeping the user's view angle
  const last = useRef(new THREE.Vector3())
  useFrame(() => {
    const c = ref.current
    const follow = activeStep()?.camera.follow
    if (!c || !follow || isFlying() || useCameraControl.getState().control === 'free') return
    const p = fx.trackers[follow]
    if (!p) return
    if (last.current.distanceToSquared(p) > 1e-7) {
      last.current.copy(p)
      void c.moveTo(p.x, p.y, p.z, true)
    }
  })

  // a direct camera: while a finger or button is down the view follows the pointer 1:1 (no
  // smoothing at all); the wheel, keys and the camera's own corrections take F's quick `follow`
  // rate (about 55 ms), and none with reduced motion
  const still = prefersReducedMotion()
  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={MIN_DISTANCE}
      maxDistance={30}
      smoothTime={still ? 0 : 1 / DAMPING.follow}
      draggingSmoothTime={0}
      // zoom toward the centre, so what is looked at stays in view
      dollyToCursor={false}
    />
  )
}
