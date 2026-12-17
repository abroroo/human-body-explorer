import * as THREE from 'three'
import { line } from '../core/centerlines'
import { Path3 } from '../core/paths'
import type { Vec3 } from '../core/types'
import type { FlowSeg } from '../particles/ParticleFlow'
import { smvBranches, smvTrunk } from '../systems/circulatory/routes'
import { BLOOD_FLOWS } from './flowsBlood'

export interface FlowDef {
  segs: FlowSeg[]
  starts?: number[]
  startWeights?: number[]
  /** particle kinds (relative weights) for flows that carry several substances */
  kinds?: number[]
  /** colour by segment, position and kind (overrides segment colours) */
  paint?: (seg: number, u: number, kind: number, out: THREE.Color) => void
  /** size multiplier by segment, position and kind */
  scale?: (seg: number, u: number, kind: number) => number
  /** per-kind routing at branch points (weights over seg.next) */
  route?: (seg: number, kind: number) => number[] | undefined
}

const memo = new Map<string, FlowDef>()

/** papilla of Vater: bile + pancreatic juice enter the descending duodenum here */
export const papilla = () => line('duodenum').at(0.33, new THREE.Vector3())

const v = (p: THREE.Vector3): Vec3 => [p.x, p.y, p.z]

export function bileDuct() {
  return Path3.spline([[-0.41, -0.45, 0.25], [-0.33, -0.5, 0.17], [-0.36, -0.63, 0.04], [-0.43, -0.83, 0.05], [-0.5, -0.98, 0.1], v(papilla())], 0.012, 0.01)
}

export function pancreaticDuct() {
  const d = line('pancreaticDuct')
  return Path3.concat([d, Path3.spline([v(d.end), v(papilla())], 0.01, 0.01)])
}

/** short radial paths leaving a tube wall (absorption) */
function radial(path: Path3, n: number, reach: number, u0 = 0, u1 = 1): FlowSeg[] {
  const segs: FlowSeg[] = []
  const p = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3(), d = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    const u = u0 + ((i + Math.random()) / n) * (u1 - u0)
    path.at(u, p)
    path.tangentAt(u, t)
    d.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).cross(t).normalize()
    const r = path.radiusAt(u)
    q.copy(p).addScaledVector(d, r * 0.4)
    const end = p.clone().addScaledVector(d, r + reach)
    segs.push({ path: Path3.fromPoints([q, end], 0.001), spread: 0 })
  }
  return segs
}

const DEFS: Record<string, () => FlowDef> = {
  /** saliva: from the four salivary glands into the mouth */
  saliva: () => {
    const target: Vec3 = [0, 3.18, 0.5]
    const segs: FlowSeg[] = [[-0.47, 3.33, 0.08], [0.47, 3.33, 0.08], [-0.27, 3.0, 0.36], [0.27, 3.0, 0.36]].map((g) => ({
      path: Path3.spline([g as Vec3, [(g[0] as number) * 0.5, 3.2, 0.45], target], 0.01, 0.01),
      spread: 0,
    }))
    return { segs, starts: [0, 1, 2, 3] }
  },
  /** acid bubbles drifting through the stomach */
  acid: () => ({ segs: [{ path: line('stomach').slice(0.12, 0.88), spread: 0.75 }] }),
  /** chyme squirted through the pylorus into the first part of the duodenum */
  chyme: () => ({
    segs: [{ path: Path3.concat([line('stomach').slice(0.8, 1), line('duodenum').slice(0, 0.3)]), spread: 0.45 }],
  }),
  bile: () => ({ segs: [{ path: bileDuct(), spread: 0.3 }] }),
  pancreatic: () => ({ segs: [{ path: pancreaticDuct(), spread: 0.3 }] }),
  /** digestive juices mixing into chyme in the descending duodenum */
  duodenalMix: () => ({ segs: [{ path: line('duodenum').slice(0.33, 1), spread: 0.6 }] }),
  /** absorbed nutrients: small intestine wall -> mesenteric veins -> toward the portal vein */
  nutrients: () => {
    const trunk = smvTrunk()
    const segs: FlowSeg[] = []
    const joins = new Map<number, number>() // trunk join position -> index of the trunk slice from there
    const branches = smvBranches()
    for (const b of branches) {
      if (!joins.has(b.tu)) {
        joins.set(b.tu, segs.length)
        segs.push({ path: trunk.slice(b.tu, 1), spread: 0.3 })
      }
    }
    const starts: number[] = []
    for (const b of branches) {
      starts.push(segs.length)
      segs.push({ path: b.path, next: [joins.get(b.tu)!], spread: 0.3 })
    }
    return { segs, starts }
  },
  /** water drawn out of the colon */
  water: () => {
    const c = line('colon')
    return { segs: radial(c, 60, 0.12, 0.05, 0.95) }
  },
  /** gut bacteria milling about in the colon */
  bacteria: () => ({ segs: [{ path: line('colon'), spread: 0.75 }] }),
}

export function flow(name: string): FlowDef {
  let f = memo.get(name)
  if (!f) {
    // blood networks live in flowsBlood.ts (looked up lazily: the two modules import each other)
    const make = DEFS[name] ?? BLOOD_FLOWS[name]
    if (!make) throw new Error(`Unknown flow ${name}`)
    f = make()
    memo.set(name, f)
  }
  return f
}

export function registerFlow(name: string, make: () => FlowDef) {
  DEFS[name] = make
}
