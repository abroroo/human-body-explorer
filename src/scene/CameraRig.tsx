import { CameraControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { organSphere } from '../core/anatomy'
import { cam, fitDistance, flyTo, flyToOrgan, goHome, HOME } from '../core/camera'
import { fx } from '../core/fx'
import { labelLayout } from '../core/labels'
import { useApp } from '../core/store'
import { ORGAN_BY_ID } from '../systems/registry'
import { TOUR_BY_ID } from '../tours'
import type { CameraSpec } from '../tours/types'

export function applyCameraSpec(spec: CameraSpec) {
  const smooth = spec.smooth ?? 0.9
  if (typeof spec.target === 'string') {
    const s = organSphere(spec.target)
    if (!s) return
    flyTo(s.center, spec.dir ?? ORGAN_BY_ID[spec.target]?.view ?? [0.2, 0.1, 1], spec.distance ?? fitDistance(s.radius), smooth)
  } else {
    flyTo(spec.target, spec.dir ?? [0, 0, 1], spec.distance ?? 3, smooth)
  }
}

export function CameraRig() {
  const ref = useRef<CameraControls>(null)
  const selected = useApp((s) => s.selected)
  const isolated = useApp((s) => s.isolated)
  const tourId = useApp((s) => s.tour.id)
  const step = useApp((s) => s.tour.step)
  const epoch = useApp((s) => s.tour.epoch)
  const ready = useApp((s) => s.ready)

  useEffect(() => {
    cam.controls = ref.current
    if (ref.current) {
      const c = ref.current
      void c.setLookAt(HOME.position.x, HOME.position.y, HOME.position.z, HOME.target.x, HOME.target.y, HOME.target.z, false)
    }
    return () => {
      cam.controls = null
    }
  }, [])

  // explore mode: fly to the clicked organ
  useEffect(() => {
    if (!ready || tourId) return
    if (selected) {
      const def = ORGAN_BY_ID[selected]
      flyToOrgan(selected, def?.view, isolated ? fitDistance(organSphere(selected)?.radius ?? 1, 0.7) : undefined)
    }
  }, [selected, isolated, ready, tourId])

  // tours: each step sets its camera
  useEffect(() => {
    if (!ready) return
    if (!tourId) {
      cam.follow = null
      goHome()
      return
    }
    const s = TOUR_BY_ID[tourId]?.steps[step]
    if (!s) return
    cam.follow = s.camera.follow ?? null
    applyCameraSpec(s.camera)
  }, [tourId, step, epoch, ready])

  // keep the visual centre in the part of the screen not covered by panels
  const size = useThree((s) => s.size)
  const offPx = useRef({ x: 0, y: 0 })
  useFrame((_, dt) => {
    const c = ref.current
    if (!c) return
    const m = labelLayout.margins
    const tx = (m.left - m.right) / 2
    const ty = (m.bottom - 56) / 2
    const k = 1 - Math.exp(-dt * 4)
    offPx.current.x += (tx - offPx.current.x) * k
    offPx.current.y += (ty - offPx.current.y) * k
    const pc = c.camera as THREE.PerspectiveCamera
    const worldPerPx = (2 * c.distance * Math.tan(THREE.MathUtils.degToRad(pc.fov / 2))) / size.height
    // camera-controls treats +y focal offset as "screen down"
    void c.setFocalOffset(-offPx.current.x * worldPerPx, offPx.current.y * worldPerPx, 0, false)
  })

  // follow a moving tracker (bolus, particle) while keeping the user's chosen view angle
  const last = useRef(new THREE.Vector3())
  useFrame(() => {
    const c = ref.current
    if (!c || !cam.follow) return
    const p = fx.trackers[cam.follow]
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
