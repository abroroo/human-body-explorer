import * as THREE from 'three'
import type { CameraControls } from '@react-three/drei'
import { organSphere } from './anatomy'
import type { Vec3 } from './types'

/**
 * Shared handle to drei's CameraControls (orbit / zoom / pan + smooth transitions). Which tracker
 * the camera follows is not stored: it is the active step's camera.follow (CameraRig).
 */
export const cam: { controls: CameraControls | null } = { controls: null }

export const HOME = { position: new THREE.Vector3(0.6, 1.3, 14.5), target: new THREE.Vector3(0, 0.45, 0) }

const tmpDir = new THREE.Vector3()

export function flyTo(target: THREE.Vector3 | Vec3, dir: Vec3 | THREE.Vector3 = [0, 0, 1], distance = 3, smooth = 0.9) {
  const c = cam.controls
  if (!c) return
  const t = target instanceof THREE.Vector3 ? target : new THREE.Vector3(...target)
  tmpDir.copy(dir instanceof THREE.Vector3 ? dir : new THREE.Vector3(...dir)).normalize()
  const p = t.clone().addScaledVector(tmpDir, distance)
  c.smoothTime = smooth * 0.35
  void c.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, true)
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
