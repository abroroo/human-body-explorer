import { useMemo } from 'react'
import * as THREE from 'three'
import { fx } from '../core/fx'
import { mergeSimple, tubeGeometry } from '../core/geometry'
import { DURATION } from '../design/tokens'
import { microMat, useDispose, useFadeIn, useMicroAnchors } from '../micro/common'
import type { EffectProps } from '../tours/effects'
import { flow } from '../tours/flows'
import { ensureFlow } from './flows'
import type { JourneyVesselsSpec } from './specs'

/**
 * 'journey:vessels': faint, rim-lit tubes along every segment of a flow, for routes the model has
 * no mesh for (the lymph vessels), so their particles travel inside something the eye can follow.
 * One merged geometry, one draw call; moved once by the pregnancy displacement when it mounts.
 */
export function JourneyVessels({ spec }: EffectProps<JourneyVesselsSpec>) {
  ensureFlow(spec.flow)
  const def = flow(spec.flow)

  const geometry = useMemo(() => {
    const tubes = def.segs.filter((s) => (s.size ?? 1) > 0).map((s) => tubeGeometry(s.path, 8, 1, false))
    const merged = mergeSimple(tubes)
    tubes.forEach((t) => t.dispose())
    const deform = fx.deform
    if (deform) {
      const pos = merged.attributes.position as THREE.BufferAttribute
      const p = new THREE.Vector3()
      for (let i = 0; i < pos.count; i++) {
        deform(p.fromBufferAttribute(pos, i))
        pos.setXYZ(i, p.x, p.y, p.z)
      }
      merged.computeBoundingSphere()
    }
    return merged
  }, [def])

  const material = useMemo(
    () => microMat(spec.color, { translucent: true, opacity: spec.opacity ?? 0.32, rim: 0.45, emissive: 0.12 }),
    [spec.color, spec.opacity],
  )
  const mats = useMemo(() => [material], [material])
  useFadeIn(mats, DURATION.gentle)
  useDispose(useMemo(() => [geometry, material], [geometry, material]))

  const anchors = useMemo(() => {
    const out: Record<string, THREE.Vector3> = {}
    for (const [id, a] of Object.entries(spec.anchors ?? {})) {
      const p = new THREE.Vector3(...a)
      fx.deform?.(p)
      out[id] = p
    }
    return out
  }, [spec.anchors])
  useMicroAnchors(anchors)

  return <mesh geometry={geometry} material={material} renderOrder={1} />
}
