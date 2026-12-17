import * as THREE from 'three'

/**
 * Runtime registry of organ meshes (GLB + procedural). Kept outside React state because meshes
 * are mutable three.js objects; `useApp.registryVersion` is bumped when it changes.
 */
const meshes = new Map<string, THREE.Mesh[]>()
const anchors = new Map<string, THREE.Vector3>()
const spheres = new Map<string, THREE.Sphere>()

export function registerOrganMeshes(id: string, list: THREE.Mesh[]) {
  meshes.set(id, list)
  anchors.delete(id)
  spheres.delete(id)
}

export function unregisterOrganMeshes(id: string, list: THREE.Mesh[]) {
  if (meshes.get(id) === list) meshes.delete(id)
}

/**
 * Forget cached bounds and label anchors. Call after moving organ meshes (pregnancy offsets), so
 * camera framing and labels follow the organs.
 */
export function invalidateOrganBounds() {
  anchors.clear()
  spheres.clear()
}

export function organMeshes(id: string) {
  return meshes.get(id) ?? []
}

export function registeredOrganIds() {
  return [...meshes.keys()]
}

export function organSphere(id: string): THREE.Sphere | null {
  const cached = spheres.get(id)
  if (cached) return cached
  const list = meshes.get(id)
  if (!list?.length) return null
  const box = new THREE.Box3()
  for (const m of list) {
    m.updateWorldMatrix(true, false)
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
    box.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld))
  }
  const s = box.getBoundingSphere(new THREE.Sphere())
  spheres.set(id, s)
  return s
}

/** A point on the organ surface, near its middle and biased toward the front, for label leaders. */
export function organAnchor(id: string, override?: [number, number, number]): THREE.Vector3 | null {
  if (override) return new THREE.Vector3(...override)
  const cached = anchors.get(id)
  if (cached) return cached
  const list = meshes.get(id)
  const s = organSphere(id)
  if (!list?.length || !s) return null
  // use the largest mesh (e.g. right lung for "lungs")
  const m = list.reduce((a, b) => (a.geometry.attributes.position.count >= b.geometry.attributes.position.count ? a : b))
  const pos = m.geometry.attributes.position
  const goal = s.center.clone().add(new THREE.Vector3(0, 0, s.radius * 0.6))
  const inv = m.matrixWorld.clone().invert()
  goal.applyMatrix4(inv)
  const v = new THREE.Vector3()
  let best = 0, bd = Infinity
  for (let i = 0; i < pos.count; i += 2) {
    v.fromBufferAttribute(pos, i)
    const d = v.distanceToSquared(goal)
    if (d < bd) { bd = d; best = i }
  }
  const a = v.fromBufferAttribute(pos, best).clone().applyMatrix4(m.matrixWorld)
  anchors.set(id, a)
  return a
}
