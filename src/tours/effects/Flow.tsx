import { useMemo } from 'react'
import * as THREE from 'three'
import { ParticleFlow, type FlowSeg } from '../../particles/ParticleFlow'
import { flow } from '../flows'
import type { EffectSpec } from '../types'
import type { EffectProps } from './index'

export interface FlowSpec extends EffectSpec {
  type: 'flow'
  flow: string
  count?: number
  size?: number
  speed?: number
  color?: string | [string, string]
  /** colours picked at random per particle */
  palette?: string[]
  spread?: number
  emissive?: number
  geometry?: 'sphere' | 'disc' | 'cube'
  prewarm?: boolean
  /** follow the pregnancy organ displacement (fx.deform); default true, since named flows run in the mother's body */
  deform?: boolean
}

/** Generic particle stream along a named flow from tours/flows.ts. */
export function Flow({ spec }: EffectProps<FlowSpec>) {
  const def = flow(spec.flow)
  const segs: FlowSeg[] = useMemo(
    () => def.segs.map((s) => ({ ...s, color: spec.color ?? s.color, spread: spec.spread ?? s.spread })),
    [def, spec.color, spec.spread],
  )
  const palette = useMemo(() => spec.palette?.map((c) => new THREE.Color(c)), [spec.palette])
  return (
    <ParticleFlow
      segs={segs}
      starts={def.starts}
      startWeights={def.startWeights}
      count={spec.count ?? 60}
      size={spec.size ?? 0.012}
      speed={spec.speed ?? 0.4}
      emissive={spec.emissive ?? 0.4}
      geometry={spec.geometry}
      prewarm={spec.prewarm}
      kinds={def.kinds ?? (palette ? palette.map(() => 1) : undefined)}
      colorFn={def.paint ?? (palette ? (_s, _u, k, out) => out.copy(palette[k]) : undefined)}
      sizeFn={def.scale}
      weightsFn={def.route}
      deform={spec.deform ?? true}
      fadeIn
    />
  )
}
