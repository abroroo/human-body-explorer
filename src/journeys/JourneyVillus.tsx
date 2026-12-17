import { useMemo } from 'react'
import * as THREE from 'three'
import { useApp } from '../core/store'
import { Path3 } from '../core/paths'
import { usePrefersReducedMotion } from '../design/motion'
import { VILLUS_SHAPE, villusPoint, villusRadiusAt, villusVessels } from '../micro/Villus'
import { ParticleFlow, type FlowSeg } from '../particles/ParticleFlow'
import type { SubstanceId } from '../shared/types'
import type { EffectProps } from '../tours/effects'
import { colorOf, onRoute, type GutRoute } from './routes'
import type { JourneyVillusSpec } from './specs'
import { particleTier } from './tier'

/**
 * 'journey:villus': the food's own substances crossing the gut villus, in their own colours,
 * each on its road out of the gut: into the blood capillaries ('portal' substances) or into the
 * central lacteal, packed into larger droplets ('lymph' substances: fats, DHA, vitamin D).
 * Drawn over the engine's villus scene (micro 'villus' with no `absorb` routes of its own), on
 * the vessels that scene exports, so the particles run exactly inside them.
 */
const { CUT, CELL_D, ARC_H } = VILLUS_SHAPE

/** 0 = arriving at the brush border, 1 = inside the cell, 2 = into the vessel, 3 = carried away */
type Role = 0 | 1 | 2 | 3

export interface VillusRoad {
  segs: FlowSeg[]
  role: Role[]
  starts: number[]
}

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

let memo: Record<'portal' | 'lymph', VillusRoad> | null = null

/** the two roads through the villus, built once on the villus' own vessels */
export function villusRoads(): Record<'portal' | 'lymph', VillusRoad> {
  if (memo) return memo
  const { venule, arcs, lacteal } = villusVessels()

  const blood: VillusRoad = { segs: [], role: [], starts: [] }
  const lymph: VillusRoad = { segs: [], role: [], starts: [] }
  const add = (n: VillusRoad, seg: FlowSeg, role: Role) => {
    n.segs.push(seg)
    n.role.push(role)
    return n.segs.length - 1
  }
  const venPieces = arcs.map((a) => add(blood, { path: venule.slice(venule.nearestU(a.end), 1), spread: 0.3 }, 3))
  const rand = rng(41)
  for (let i = 0; i < 24; i++) {
    const side = i % 2 ? 1 : -1
    const phi = side * (CUT + 0.1 + rand() * 0.6)
    const h = 0.25 + rand() * 0.95
    const r = villusRadiusAt(h)
    const out = villusPoint(0.66, phi * 0.82, h + 0.06)
    const brush = villusPoint(r + 0.016, phi, h)
    const inner = villusPoint(r - CELL_D - 0.012, phi, h)
    const approach = Path3.spline([out, out.clone().lerp(brush, 0.6).add(new THREE.Vector3(0, 0.02, 0)), brush], 0.02, 0.01)
    const through = Path3.fromPoints([brush, inner], 0.01)
    // blood road: through the cell into the nearest capillary arc, then down the venule
    const k = ARC_H.reduce((best, hh, j) => (Math.abs(hh - h) < Math.abs(ARC_H[best] - h) ? j : best), 0)
    const uOn = Math.min(0.92, arcs[k].nearestU(inner))
    const onArc = arcs[k].at(uOn, new THREE.Vector3())
    const b0 = blood.segs.length
    blood.starts.push(b0)
    add(blood, { path: approach, next: [b0 + 1], spread: 0.2 }, 0)
    add(blood, { path: through, next: [b0 + 2], spread: 0.1, speed: 0.22 }, 1)
    add(blood, { path: Path3.fromPoints([inner, onArc], 0.01), next: [b0 + 3], spread: 0.1, speed: 0.6 }, 2)
    add(blood, { path: arcs[k].slice(uOn, 1), next: [venPieces[k]], spread: 0.3 }, 3)
    // lymph road: packed inside the cell, then into the lacteal and down
    const uL = lacteal.nearestU(villusPoint(0, 0, Math.min(h, 1.15)))
    const onLacteal = lacteal.at(uL, new THREE.Vector3())
    const f0 = lymph.segs.length
    lymph.starts.push(f0)
    add(lymph, { path: approach, next: [f0 + 1], spread: 0.2 }, 0)
    add(lymph, { path: through, next: [f0 + 2], spread: 0.1, speed: 0.18 }, 1)
    add(lymph, { path: Path3.fromPoints([inner, onLacteal], 0.01), next: [f0 + 3], spread: 0.1, speed: 0.45 }, 2)
    add(lymph, { path: lacteal.slice(uL, 1), spread: 0.4, speed: 0.7 }, 3)
  }
  memo = { portal: blood, lymph }
  return memo
}

/** particles per substance on one road, before the render tier */
const PER_SUBSTANCE = 34
/** at most this many particles on one road */
const PER_ROAD = 80

function Road({ road, substances }: { road: GutRoute; substances: SubstanceId[] }) {
  const quality = useApp((s) => s.quality)
  const reducedMotion = usePrefersReducedMotion()
  const net = villusRoads()[road === 'lymph' ? 'lymph' : 'portal']
  const colors = useMemo(() => substances.map((s) => new THREE.Color(colorOf(s))), [substances])
  const kinds = useMemo(() => substances.map(() => 1), [substances])
  const packed = road === 'lymph'
  const { count, speed } = particleTier(Math.min(PER_ROAD, PER_SUBSTANCE * substances.length), 0.3, { quality, reducedMotion })
  return (
    <ParticleFlow
      segs={net.segs}
      starts={net.starts}
      count={count}
      size={packed ? 0.026 : 0.022}
      speed={speed}
      // a stop lasts seconds: the whole road is already travelled when it starts
      prewarm
      fadeIn
      emissive={0.6}
      kinds={kinds}
      colorFn={(_s, _u, k, out) => out.copy(colors[k])}
      // in the blood the molecules thin out; in the lymph they travel as larger packed droplets
      sizeFn={(s) => (net.role[s] >= 2 ? (packed ? 1.15 : 0.75) : 1)}
      renderOrder={8}
    />
  )
}

export function JourneyVillus({ spec }: EffectProps<JourneyVillusSpec>) {
  const portal = useMemo(() => onRoute(spec.substances, 'portal'), [spec.substances])
  const lymph = useMemo(() => onRoute(spec.substances, 'lymph'), [spec.substances])
  return (
    <group>
      {portal.length > 0 && <Road road="portal" substances={portal} />}
      {lymph.length > 0 && <Road road="lymph" substances={lymph} />}
    </group>
  )
}
