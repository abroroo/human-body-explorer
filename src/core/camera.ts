import * as THREE from 'three'
import type { CameraControls } from '@react-three/drei'
import { ease, prefersReducedMotion } from '../design/motion'
import { DURATION } from '../design/tokens'
import { organSphere } from './anatomy'
import type { Vec3 } from './types'

/**
 * Shared handle to drei's CameraControls (orbit / zoom / pan). Which tracker the camera follows is
 * not stored: it is the active step's camera.follow (CameraRig).
 */
export const cam: { controls: CameraControls | null } = { controls: null }

/** Vertical field of view of the scene camera (degrees). */
export const CAMERA_FOV = 38

/**
 * Distance at which a sphere of `radius` fits the part of the 390 x 844 reference screen that a
 * screen's panels leave free (`freeShare` of its height), with the camera's field of view. Preset
 * distances are fitted for that reference; CameraRig adapts them to other screens.
 */
export function fitSphereDistance(radius: number, freeShare = 1): number {
  const t = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2))
  const halfY = Math.atan(t * Math.min(1, Math.max(0.1, freeShare)))
  const halfX = Math.atan(t * REFERENCE_ASPECT)
  return radius / Math.sin(Math.min(halfY, halfX))
}

export const HOME = { position: new THREE.Vector3(0.6, 1.3, 14.5), target: new THREE.Vector3(0, 0.45, 0) }

/**
 * Camera distances of Inside Nine (tour steps and scene presets) are fitted for a 390 x 844
 * portrait phone with its panels. Other screens keep at least that content in view: the camera
 * moves farther on a narrower screen, and farther on a shorter one, where the same panels leave less
 * of the height free (a phone browser with its toolbars). Never closer: a wider screen simply shows
 * more around the subject. The legacy explorer is not scaled.
 */
export const REFERENCE = { width: 390, height: 844 } as const
const REFERENCE_ASPECT = REFERENCE.width / REFERENCE.height

/**
 * Pure: the factor for a fitted distance on a `width` x `height` screen whose panels cover
 * `panels` px of its height (top plus bottom).
 */
export function portraitDistanceScale(width: number, height: number, panels = 0): number {
  if (!(width > 0) || !(height > 0)) return 1
  const byWidth = Math.max(1, REFERENCE_ASPECT / (width / height))
  const p = Math.min(Math.max(0, panels), height * 0.75, REFERENCE.height * 0.75)
  const byHeight = (REFERENCE.height - p) / REFERENCE.height / ((height - p) / height)
  return Math.min(1.8, Math.max(byWidth, byHeight))
}

// --- flights -------------------------------------------------------------------------------------
// Transient animation state (one flight at a time), stepped by CameraRig every frame. The offset
// from the target is interpolated in spherical coordinates, so the camera orbits around the body
// instead of cutting through it.

interface Flight {
  fromTarget: THREE.Vector3
  toTarget: THREE.Vector3
  from: THREE.Spherical
  to: THREE.Spherical
  start: number
  duration: number
}

let flight: Flight | null = null
const listeners = new Set<() => void>()

/** Called when the camera jumps instead of flying (reduced motion): the shell dips the scene. */
export function onCameraJump(fn: () => void) {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

export const isFlying = () => flight !== null

/** Stops a flight where it is (the user grabbed the scene). */
export const cancelFlight = () => {
  flight = null
}

const tmpDir = new THREE.Vector3()
const tmpPos = new THREE.Vector3()
const tmpTarget = new THREE.Vector3()
const tmpOffset = new THREE.Vector3()
const now = () => performance.now() / 1000

/**
 * Moves the camera to look at `target` from `dir`, `distance` away. Eased with EASE.inOut over
 * DURATION.scene (scaled by `smooth`, the legacy smoothing time, 0.9 = 1.2 s; capped at 1.5 s).
 * With reduced motion it jumps and the shell covers the jump with a 200 ms fade.
 */
export function flyTo(target: THREE.Vector3 | Vec3, dir: Vec3 | THREE.Vector3 = [0, 0, 1], distance = 3, smooth = 0.9) {
  const c = cam.controls
  if (!c) return
  const t = target instanceof THREE.Vector3 ? target.clone() : new THREE.Vector3(...target)
  tmpDir.copy(dir instanceof THREE.Vector3 ? dir : new THREE.Vector3(...dir)).normalize()
  const end = t.clone().addScaledVector(tmpDir, distance)
  if (prefersReducedMotion() || smooth <= 0) {
    flight = null
    void c.setLookAt(end.x, end.y, end.z, t.x, t.y, t.z, false)
    for (const fn of listeners) fn()
    return
  }
  c.getPosition(tmpPos)
  c.getTarget(tmpTarget)
  const from = new THREE.Spherical().setFromVector3(tmpOffset.subVectors(tmpPos, tmpTarget))
  const to = new THREE.Spherical().setFromVector3(tmpOffset.subVectors(end, t))
  // take the short way round
  const d = to.theta - from.theta
  if (d > Math.PI) to.theta -= 2 * Math.PI
  else if (d < -Math.PI) to.theta += 2 * Math.PI
  flight = {
    fromTarget: tmpTarget.clone(),
    toTarget: t,
    from,
    to,
    start: now(),
    duration: Math.min(1.5, Math.max(0.2, DURATION.scene * (smooth / 0.9))),
  }
}

const sph = new THREE.Spherical()

/** Advances the flight (CameraRig, every frame). */
export function stepFlight() {
  const c = cam.controls
  if (!c || !flight) return
  const f = flight
  const k = Math.min(1, (now() - f.start) / f.duration)
  const e = ease.inOut(k)
  tmpTarget.lerpVectors(f.fromTarget, f.toTarget, e)
  sph.set(
    THREE.MathUtils.lerp(f.from.radius, f.to.radius, e),
    THREE.MathUtils.lerp(f.from.phi, f.to.phi, e),
    THREE.MathUtils.lerp(f.from.theta, f.to.theta, e),
  )
  tmpPos.setFromSpherical(sph).add(tmpTarget)
  void c.setLookAt(tmpPos.x, tmpPos.y, tmpPos.z, tmpTarget.x, tmpTarget.y, tmpTarget.z, false)
  if (k >= 1) flight = null
}

/** Distance at which a sphere of radius r fills about `fill` of the viewport height. */
export function fitDistance(r: number, fill = 0.55) {
  const c = cam.controls
  const fov = c ? (c.camera as THREE.PerspectiveCamera).fov : 40
  return r / Math.sin(THREE.MathUtils.degToRad(fov / 2)) / fill
}

export function flyToOrgan(id: string, dir?: Vec3, distance?: number, smooth = 0.9) {
  const s = organSphere(id)
  if (!s) return
  flyTo(s.center, dir ?? [0.25, 0.1, 1], distance ?? Math.max(0.9, fitDistance(s.radius)), smooth)
}

export function goHome(smooth = 1) {
  flyTo(HOME.target, HOME.position.clone().sub(HOME.target), HOME.position.distanceTo(HOME.target), smooth)
}
