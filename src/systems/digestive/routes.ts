import { line } from '../../core/centerlines'
import { Path3, Route } from '../../core/paths'
import type { Vec3 } from '../../core/types'

/** Mouth landmarks (scene units). Lips sit just behind the face surface of the body hull. */
export const MOUTH = {
  lips: [0, 3.2, 0.84] as Vec3,
  tongue: [0, 3.13, 0.45] as Vec3,
  back: [0, 3.2, 0.08] as Vec3,
}

let cachedMouth: Path3 | null = null
let cachedPharynx: Path3 | null = null
let cachedFood: Route | null = null

/** Lips -> over the tongue -> back of the mouth. */
export function mouthPath() {
  cachedMouth ??= Path3.spline([MOUTH.lips, [0, 3.22, 0.6], [0, 3.23, 0.32], MOUTH.back], [0.05, 0.06], 0.015)
  return cachedMouth
}

/** Back of the mouth -> pharynx -> top of the esophagus (from the BodyParts3D centerline). */
export function pharynxPath() {
  if (!cachedPharynx) {
    const top = line('esophagus').start
    cachedPharynx = Path3.spline(
      [MOUTH.back, [0, 3.12, -0.04], [0, 2.92, -0.08], [0, 2.74, -0.11], [top.x, top.y, top.z]],
      [0.075, 0.06],
      0.015,
    )
  }
  return cachedPharynx
}

/** The whole food route, addressable as "segment:fraction" (e.g. "stomach:0.5"). */
export function foodRoute() {
  cachedFood ??= new Route([
    { name: 'mouth', path: mouthPath() },
    { name: 'pharynx', path: pharynxPath() },
    { name: 'esophagus', path: line('esophagus') },
    { name: 'stomach', path: line('stomach') },
    { name: 'duodenum', path: line('duodenum') },
    { name: 'jejunum', path: line('jejunum') },
    { name: 'ileum', path: line('ileum') },
    { name: 'colon', path: line('colon') },
    { name: 'rectum', path: line('rectum') },
  ])
  return cachedFood
}
