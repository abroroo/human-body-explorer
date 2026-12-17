import * as THREE from 'three'
import type { Path3 } from './paths'

/**
 * Tube swept along a Path3 with per-point radius (unlike THREE.TubeGeometry), rounded end caps,
 * and an `aU` attribute (arc-length fraction) so peristalsis waves can run along it.
 */
export function tubeGeometry(path: Path3, radial = 14, radiusScale = 1, caps = true): THREE.BufferGeometry {
  const n = path.n
  const pos: number[] = []
  const nor: number[] = []
  const au: number[] = []
  const idx: number[] = []
  const P = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), V = new THREE.Vector3()
  // parallel transport
  const frames: [THREE.Vector3, THREE.Vector3][] = []
  path.point(Math.min(1, n - 1), T).sub(path.point(0, P)).normalize()
  N.set(0, 0, 1).cross(T)
  if (N.lengthSq() < 1e-6) N.set(1, 0, 0).cross(T)
  N.normalize()
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1)
    path.point(b, T).sub(path.point(a, P))
    if (T.lengthSq() < 1e-12) T.set(0, 1, 0)
    T.normalize()
    N.addScaledVector(T, -N.dot(T)).normalize()
    B.crossVectors(T, N)
    frames.push([N.clone(), B.clone()])
  }
  for (let i = 0; i < n; i++) {
    path.point(i, P)
    const r = path.rad[i] * radiusScale
    const [Ni, Bi] = frames[i]
    const u = path.length > 0 ? path.cum[i] / path.length : 0
    for (let j = 0; j <= radial; j++) {
      const ang = (j / radial) * Math.PI * 2
      V.copy(Ni).multiplyScalar(Math.cos(ang)).addScaledVector(Bi, Math.sin(ang))
      pos.push(P.x + V.x * r, P.y + V.y * r, P.z + V.z * r)
      nor.push(V.x, V.y, V.z)
      au.push(u)
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j
      const b = a + radial + 1
      idx.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  if (caps) {
    for (const [end, sign] of [[0, -1], [n - 1, 1]] as const) {
      // hemispherical cap
      path.point(end, P)
      const a = Math.max(0, end - 1), b = Math.min(n - 1, end + 1)
      path.point(b, T).sub(path.point(a, V)).normalize().multiplyScalar(sign)
      const r = path.rad[end] * radiusScale
      const [Ni, Bi] = frames[end]
      const rings = 4
      const base = pos.length / 3
      const u = end === 0 ? 0 : 1
      for (let k = 1; k <= rings; k++) {
        const phi = (k / rings) * (Math.PI / 2)
        const rr = Math.cos(phi) * r, off = Math.sin(phi) * r
        for (let j = 0; j <= radial; j++) {
          const ang = (j / radial) * Math.PI * 2
          V.copy(Ni).multiplyScalar(Math.cos(ang)).addScaledVector(Bi, Math.sin(ang))
          const nx = V.x * Math.cos(phi) + T.x * Math.sin(phi)
          const ny = V.y * Math.cos(phi) + T.y * Math.sin(phi)
          const nz = V.z * Math.cos(phi) + T.z * Math.sin(phi)
          pos.push(P.x + V.x * rr + T.x * off, P.y + V.y * rr + T.y * off, P.z + V.z * rr + T.z * off)
          nor.push(nx, ny, nz)
          au.push(u)
        }
      }
      const ringStart = end * (radial + 1)
      for (let k = 0; k < rings; k++) {
        const r0 = k === 0 ? ringStart : base + (k - 1) * (radial + 1)
        const r1 = base + k * (radial + 1)
        for (let j = 0; j < radial; j++) {
          if (sign > 0) idx.push(r0 + j, r1 + j, r0 + j + 1, r0 + j + 1, r1 + j, r1 + j + 1)
          else idx.push(r0 + j, r0 + j + 1, r1 + j, r0 + j + 1, r1 + j + 1, r1 + j)
        }
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('aU', new THREE.Float32BufferAttribute(au, 1))
  g.setIndex(idx)
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}

/** Fill an `aU` attribute on an arbitrary mesh by projecting vertices onto a centerline. */
export function addLumenParam(geometry: THREE.BufferGeometry, path: Path3) {
  const pos = geometry.attributes.position
  const au = new Float32Array(pos.count)
  const px = path.pts, n = path.n
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    let best = 0, bd = Infinity
    for (let k = 0; k < n; k++) {
      const d = (px[k * 3] - x) ** 2 + (px[k * 3 + 1] - y) ** 2 + (px[k * 3 + 2] - z) ** 2
      if (d < bd) { bd = d; best = k }
    }
    au[i] = path.length > 0 ? path.cum[best] / path.length : 0
  }
  geometry.setAttribute('aU', new THREE.BufferAttribute(au, 1))
}

/** Merge several geometries (non-indexed or indexed) keeping position/normal only. */
export function mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], idx: number[] = []
  let off = 0
  for (const g0 of geos) {
    const g = g0.index ? g0 : g0
    const p = g.attributes.position, nn = g.attributes.normal
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      nor.push(nn.getX(i), nn.getY(i), nn.getZ(i))
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off)
    else for (let i = 0; i < p.count; i++) idx.push(i + off)
    off += p.count
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  out.setIndex(idx)
  out.computeBoundingBox()
  out.computeBoundingSphere()
  return out
}

/**
 * GLB meshes exported with meshopt/quantization store int16 positions and put the
 * de-quantization in the node transform. Bake the world matrix into a float geometry so
 * every organ lives in plain scene coordinates.
 */
export function bakeWorldGeometry(src: THREE.Mesh): THREE.BufferGeometry {
  src.updateWorldMatrix(true, false)
  const g = new THREE.BufferGeometry()
  const p = src.geometry.attributes.position
  const pos = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    pos[i * 3] = p.getX(i)
    pos[i * 3 + 1] = p.getY(i)
    pos[i * 3 + 2] = p.getZ(i)
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  if (src.geometry.index) g.setIndex(Array.from(src.geometry.index.array as ArrayLike<number>))
  g.applyMatrix4(src.matrixWorld)
  g.computeVertexNormals()
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}
