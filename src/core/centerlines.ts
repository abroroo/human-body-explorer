import * as THREE from 'three'
import data from '../data/centerlines.json'
import { Path3 } from './paths'
import type { Vec3 } from './types'

/**
 * Flow centerlines extracted from the BodyParts3D meshes by tools/build_assets.py
 * (scene units: 1 = 10 cm, +Y up, +Z anterior, +X = body's left).
 */
type Raw = { p: number[]; r: number[] }
const raw = (data as unknown as { lines: Record<string, Raw>; landmarks: Record<string, Vec3> })

const cache = new Map<string, Path3>()

export function line(name: string): Path3 {
  let p = cache.get(name)
  if (!p) {
    const r = raw.lines[name]
    if (!r) throw new Error(`Unknown centerline: ${name}`)
    p = new Path3(r.p, r.r)
    cache.set(name, p)
  }
  return p
}

export function lineNames(prefix: string) {
  return Object.keys(raw.lines).filter((k) => k.startsWith(prefix))
}

export function landmark(name: string) {
  return new THREE.Vector3(...raw.landmarks[name])
}
