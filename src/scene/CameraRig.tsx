import { CameraControls, CameraControlsImpl } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { organSphere } from '../core/anatomy'
import { cam, cancelFlight, fitDistance, flyTo, flyToOrgan, goHome, HOME, isFlying, portraitDistanceScale, stepFlight } from '../core/camera'
import { fx } from '../core/fx'
import { labelLayout } from '../core/labels'
import { useApp } from '../core/store'
import { ORGAN_BY_ID } from '../systems/registry'
import { activeStep, TOUR_BY_ID } from '../tours'
import type { CameraSpec } from '../tours/types'
import { activePreset } from './visual'

const { ACTION } = CameraControlsImpl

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
 * scene preset of the flow (Inside Nine), else the legacy explorer's rules (?explore=1 only).
 * Every flight is eased (core/camera.ts); the view centre stays in the part of the screen that
 * panels leave free.
 */
export function CameraRig() {
  const ref = useRef<CameraControls>(null)
  const explore = useApp((s) => s.flow.kind === 'explore')
  const selected = useApp((s) => s.selected)
  const isolated = useApp((s) => s.isolated)
  const tourId = useApp((s) => s.tour.id)
  const step = useApp((s) => s.tour.step)
  const epoch = useApp((s) => s.tour.epoch)
  const ready = useApp((s) => s.ready)
  const size = useThree((s) => s.size)

  useEffect(() => {
    const c = ref.current
    cam.controls = c
    if (c) {
      void c.setLookAt(HOME.position.x, HOME.position.y, HOME.position.z, HOME.target.x, HOME.target.y, HOME.target.z, false)
      // the user grabbing the scene always wins over a flight
      c.addEventListener('controlstart', cancelFlight)
    }
    return () => {
      c?.removeEventListener('controlstart', cancelFlight)
      cam.controls = null
    }
  }, [])

  // Inside Nine: turn the body, pinch to look closer; no panning away from it
  useEffect(() => {
    const c = ref.current
    if (!c) return
    c.mouseButtons.right = explore ? ACTION.TRUCK : ACTION.NONE
    c.touches.two = explore ? ACTION.TOUCH_DOLLY_TRUCK : ACTION.TOUCH_DOLLY
    c.touches.three = explore ? ACTION.TOUCH_TRUCK : ACTION.NONE
  }, [explore])

  // explore mode: fly to the clicked organ
  useEffect(() => {
    if (!explore || !ready || tourId) return
    if (selected) {
      const def = ORGAN_BY_ID[selected]
      flyToOrgan(selected, def?.view, isolated ? fitDistance(organSphere(selected)?.radius ?? 1, 0.7) : undefined)
    }
  }, [explore, selected, isolated, ready, tourId])

  // explore mode: tours set their camera per step, home otherwise
  useEffect(() => {
    if (!explore || !ready) return
    if (!tourId) {
      goHome()
      return
    }
    const s = TOUR_BY_ID[tourId]?.steps[step]
    if (s) applyCameraSpec(s.camera)
  }, [explore, tourId, step, epoch, ready])

  // Inside Nine: the step's camera, else the preset's; flown again when either changes, when a step
  // restarts, or when the screen or its panels change the fit noticeably (not for every pixel a
  // sheet moves while it slides in)
  const applied = useRef<{ spec: CameraSpec | null; epoch: number; scale: number }>({ spec: null, epoch: -1, scale: 0 })
  useFrame(() => {
    const s = useApp.getState()
    if (s.flow.kind === 'explore' || !s.ready) return
    const spec = activeStep()?.camera ?? activePreset(s)?.camera ?? null
    const m = labelLayout.margins
    const scale = portraitDistanceScale(size.width, size.height, m.top + m.bottom)
    const a = applied.current
    if (!spec || (spec === a.spec && s.tour.epoch === a.epoch && Math.abs(scale - a.scale) < 0.08)) return
    if (applyCameraSpec(spec, scale)) applied.current = { spec, epoch: s.tour.epoch, scale }
  })

  useFrame(stepFlight)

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
    if (!c || !follow || isFlying()) return
    const p = fx.trackers[follow]
    if (!p) return
    if (last.current.distanceToSquared(p) > 1e-7) {
      last.current.copy(p)
      void c.moveTo(p.x, p.y, p.z, true)
    }
  })

  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={0.25}
      maxDistance={22}
      smoothTime={0.3}
      draggingSmoothTime={0.08}
      dollyToCursor
    />
  )
}
