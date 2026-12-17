import * as THREE from 'three'
import { line } from '../core/centerlines'
import { Path3 } from '../core/paths'
import type { Vec3 } from '../core/types'
import type { FlowSeg } from '../particles/ParticleFlow'
import {
  hepaticVeins,
  imv,
  IVC_JUNCTION,
  ivcToRA,
  leftHeart,
  PORTA,
  portalBranches,
  portalTrunk,
  pvToLA,
  rightHeart,
  smaExtension,
  smvBranches,
  smvTrunk,
  svcToRA,
} from '../systems/circulatory/routes'
import { bileDuct } from './flows'
import type { FlowDef } from './flows'
import { BLOOD, SUBSTANCES } from './substances'

/**
 * Blood-borne particle networks for the portal tour: gut -> mesenteric veins -> portal vein ->
 * liver (processing) -> hepatic veins -> inferior vena cava -> heart, plus where the liver's
 * waste goes (bile to the gut, blood to the kidneys and urine).
 */

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** a deterministic jitter so the network looks the same each visit */
function jitter(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296 - 0.5
  }
}

// stage of each segment: 0 = on the way to the liver, 1 = inside the liver (processing),
// 2 = leaving the liver, 3 = stored in the liver (dead end)
function portal(): FlowDef {
  const rnd = jitter(7)
  const segs: FlowSeg[] = []
  const stage: number[] = []
  const push = (seg: FlowSeg, st: number) => {
    segs.push(seg)
    stage.push(st)
    return segs.length - 1
  }

  // out: top of the IVC -> right atrium (dead end, particles fade at the heart)
  const ivc = line('ivc')
  const uJ = ivc.nearestU(new THREE.Vector3(...IVC_JUNCTION))
  const toHeart = push({ path: Path3.concat([ivc.slice(uJ, 1), ivcToRA()]), spread: 0.5 }, 2)

  // hepatic veins, entered part-way along their length
  const hv = hepaticVeins()
  const hvIn = hv.map((p) => [0, 0.2, 0.4].map((u) => ({ u, seg: push({ path: p.slice(u, 1), next: [toHeart], spread: 0.45 }, 2) })))

  // sinusoid hops from each portal-branch tip to the nearest hepatic veins, plus glucose stores
  const branches = portalBranches()
  const tipNext: { hops: number[]; stores: number[] }[] = []
  const P = new THREE.Vector3()
  for (const b of branches) {
    const tip = b.end
    const order = hv.map((p, i) => ({ i, d: p.at(0.2, P).distanceTo(tip) })).sort((x, y) => x.d - y.d)
    const hops: number[] = []
    for (const { i } of order.slice(0, 2))
      for (const entry of hvIn[i]) {
        const to = hv[i].at(entry.u, new THREE.Vector3())
        const mid = tip.clone().lerp(to, 0.5).add(new THREE.Vector3(rnd(), rnd(), rnd()).multiplyScalar(0.12))
        hops.push(push({ path: Path3.spline([tip, mid, to], 0.035, 0.012), next: [entry.seg], spread: 0.9, speed: 0.35 }, 1))
      }
    const stores: number[] = []
    for (let k = 0; k < 2; k++) {
      const end = tip.clone().add(new THREE.Vector3(rnd(), rnd(), rnd()).multiplyScalar(0.3))
      stores.push(push({ path: Path3.spline([tip, tip.clone().lerp(end, 0.5).addScalar(rnd() * 0.05), end], 0.03, 0.012), spread: 0.8, speed: 0.3 }, 3))
    }
    tipNext.push({ hops, stores })
  }
  const branchSeg = (i: number, path: Path3) => push({ path, next: [...tipNext[i].hops, ...tipNext[i].stores], spread: 0.5 }, 0)

  // portal branches: 1 and 2 leave branch 0 part-way; 3 and 4 leave the trunk at the porta
  const b0 = branches[0]
  const u1 = b0.nearestU(branches[1].start)
  const b0tail = branchSeg(0, b0.slice(u1, 1))
  const b1 = branchSeg(1, branches[1])
  const b2 = branchSeg(2, branches[2])
  const b3 = branchSeg(3, branches[3])
  const b4 = branchSeg(4, branches[4])
  const b0head = push({ path: b0.slice(0, u1), next: [b0tail, b1, b2], weights: [1, 0.7, 0.7], spread: 0.5 }, 0)
  const trunk = portalTrunk()
  const uP = trunk.nearestU(new THREE.Vector3(...PORTA))
  const trunkTail = push({ path: trunk.slice(uP, 1), next: [b0head], spread: 0.5 }, 0)
  const trunkHead = push({ path: trunk.slice(0, uP), next: [trunkTail, b3, b4], weights: [2.4, 1, 0.6], spread: 0.55 }, 0)

  // collecting: small-intestine veins -> superior mesenteric vein; colon -> inferior mesenteric -> splenic
  const smv = smvTrunk()
  const joins = new Map<number, number>()
  const starts: number[] = []
  const startWeights: number[] = []
  for (const b of smvBranches()) {
    if (!joins.has(b.tu)) joins.set(b.tu, push({ path: smv.slice(b.tu, 1), next: [trunkHead], spread: 0.35 }, 0))
    starts.push(push({ path: b.path, next: [joins.get(b.tu)!], spread: 0.3 }, 0))
    startWeights.push(1)
  }
  const sv = line('splenicVein')
  const im = imv()
  const svTail = push({ path: sv.slice(sv.nearestU(im.end), 1), next: [trunkHead], spread: 0.4 }, 0)
  starts.push(push({ path: im, next: [svTail], spread: 0.3 }, 0))
  startWeights.push(1.2)

  // branch tips: glucose is often stored (as glycogen), amino acids sometimes kept, toxins/caffeine never
  const tipAt = new Map<number, { nh: number; ns: number }>()
  for (const [i, seg] of [b0tail, b1, b2, b3, b4].entries()) tipAt.set(seg, { nh: tipNext[i].hops.length, ns: tipNext[i].stores.length })
  const storeShare = [0.4, 0.15, 0, 0]

  const from = SUBSTANCES.map((s) => new THREE.Color(s.color))
  const to = SUBSTANCES.map((s) => new THREE.Color(s.done ?? s.color))
  const glycogen = new THREE.Color('#fff4cf')

  return {
    segs,
    starts,
    startWeights,
    kinds: SUBSTANCES.map((s) => s.weight),
    paint: (seg, u, k, out) => {
      const st = stage[seg]
      if (st === 0) out.copy(from[k])
      else if (st === 1) out.copy(from[k]).lerp(to[k], smoothstep(0.15, 0.85, u))
      else if (st === 3) out.copy(from[k]).lerp(glycogen, u)
      else out.copy(to[k])
    },
    scale: (seg, u, k) => {
      const st = stage[seg]
      if (k >= 2) return st === 0 ? 1 : st === 1 ? 1 - 0.35 * smoothstep(0.15, 0.85, u) : 0.65
      return st === 3 ? 1 + 0.5 * u : 1
    },
    route: (seg, k) => {
      const t = tipAt.get(seg)
      if (!t) return undefined
      const share = storeShare[k]
      return [...Array(t.nh).fill((1 - share) / t.nh), ...Array(t.ns).fill(share / t.ns)]
    },
  }
}

/** processed waste leaving the liver in bile: liver -> bile ducts -> duodenum */
function bileWaste(): FlowDef {
  const duct = bileDuct()
  const segs: FlowSeg[] = []
  const gut = line('duodenum').slice(0.33, 0.7)
  segs.push({ path: Path3.concat([duct, gut]), spread: 0.4 })
  const sources: Vec3[] = [[-0.78, -0.12, 0.0], [-0.62, 0.06, 0.08], [-0.24, -0.12, 0.42], [-0.6, -0.3, -0.18], [0.06, -0.04, 0.44], [-0.4, 0.05, 0.3]]
  const starts: number[] = []
  for (const s of sources) {
    const a = new THREE.Vector3(...s)
    const mid = a.clone().lerp(duct.start, 0.55).add(new THREE.Vector3(0, 0.05, 0.03))
    starts.push(segs.length)
    segs.push({ path: Path3.spline([a, mid, duct.start], 0.03, 0.012), next: [0], spread: 0.6, speed: 0.6 })
  }
  return { segs, starts }
}

/** water-soluble waste reaching the kidneys: aorta -> renal arteries -> kidney -> ureters -> bladder */
function renalWaste(): FlowDef {
  const aorta = line('aortaToRightIliac')
  const rr = line('renalArteryRight')
  const rl = line('renalArteryLeft')
  const u0 = aorta.nearestU(new THREE.Vector3(0.08, 0.1, 0.0))
  const uL = aorta.nearestU(rl.start)
  const uR = aorta.nearestU(rr.start)
  const segs: FlowSeg[] = []
  const push = (seg: FlowSeg) => (segs.push(seg), segs.length - 1)
  const side = (artery: Path3, ureter: Path3, out: number) => {
    // through the kidney: artery tip -> filtering units in the cortex -> collecting -> renal pelvis
    const tip = artery.end
    const pelvis = ureter.start
    const hops: number[] = []
    for (let k = 0; k < 3; k++) {
      const cortex = tip.clone().lerp(pelvis, 0.5).add(new THREE.Vector3(Math.sign(tip.x) * 0.12, (k - 1) * 0.16, -0.05))
      hops.push(push({ path: Path3.spline([tip, cortex, pelvis], 0.03, 0.012), next: [out], spread: 0.6, speed: 0.4, color: ['#5fd65a', '#ffe066'] }))
    }
    return push({ path: artery, next: hops, spread: 0.4, color: '#5fd65a' })
  }
  const urineR = push({ path: line('ureterRight'), spread: 0.4, color: '#ffe066', speed: 1.3 })
  const urineL = push({ path: line('ureterLeft'), spread: 0.4, color: '#ffe066', speed: 1.3 })
  const right = side(rr, line('ureterRight'), urineR)
  const left = side(rl, line('ureterLeft'), urineL)
  const toRight = push({ path: aorta.slice(uL, uR), next: [right], spread: 0.4, color: '#5fd65a' })
  const down = push({ path: aorta.slice(u0, uL), next: [left, toRight], spread: 0.5, color: '#5fd65a' })
  return { segs, starts: [down] }
}

// ---------------------------------------------------------------------------------------------
// the double circulation
// ---------------------------------------------------------------------------------------------


const memoNet = new Map<string, unknown>()
function once<T>(key: string, make: () => T): T {
  if (!memoNet.has(key)) memoNet.set(key, make())
  return memoNet.get(key) as T
}

/** where each pulmonary artery ends in the lung, and the nearest pulmonary-vein starts */
export const lungUnits = () =>
  once('lungUnits', () => {
    const pas = [...Array(14)].map((_, i) => line(`pulmArtery${i}`))
    const pvs = [...Array(16)].map((_, i) => line(`pulmVein${i}`))
    return pas.map((pa, i) => {
      const tip = pa.end
      const near = pvs
        .map((pv, j) => ({ j, d: pv.start.distanceTo(tip) + (Math.sign(pv.start.x) !== Math.sign(tip.x) ? 10 : 0) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 2)
        .map((x) => x.j)
      return { artery: i, tip, veins: near }
    })
  })

function circulation(): FlowDef {
  const P = BLOOD
  const segs: FlowSeg[] = []
  const push = (path: Path3, color: FlowSeg['color'], extra: Partial<FlowSeg> = {}) => {
    segs.push({ path, color, spread: 0.5, ...extra })
    return segs.length - 1
  }
  const link = (from: number, to: number[], weights?: number[]) => {
    segs[from].next = to
    if (weights) segs[from].weights = weights
  }
  /** capillary bed: a slow, slightly smaller hop through tissue that changes the blood's colour */
  const bed = (pts: (Vec3 | THREE.Vector3)[], from: string, to: string, next: number) => {
    const i = push(Path3.spline(pts, 0.05, 0.02), [from, to], { speed: 0.4, spread: 0.9, size: 0.75 })
    link(i, [next])
    return i
  }

  // heart
  const rh = push(rightHeart(), P.poor, { speed: 0.8 })
  const lh = push(leftHeart(), P.rich, { speed: 0.8 })
  const svcIn = push(svcToRA(), P.poor)
  const ivcIn = push(ivcToRA(), P.poor)
  link(svcIn, [rh])
  link(ivcIn, [rh])

  // pulmonary loop: right heart -> pulmonary arteries -> alveolar capillaries -> pulmonary veins -> left heart
  const pv = [...Array(16)].map((_, i) => push(Path3.concat([line(`pulmVein${i}`), pvToLA(i)]), P.rich))
  pv.forEach((i) => link(i, [lh]))
  const pa: number[] = []
  for (const u of lungUnits()) {
    const a = push(line(`pulmArtery${u.artery}`), P.poor)
    const hops = u.veins.map((j) => {
      const to = line(`pulmVein${j}`).start
      const mid = u.tip.clone().lerp(to, 0.5).add(new THREE.Vector3(Math.sign(u.tip.x) * 0.08, 0.04, 0.02))
      return bed([u.tip, mid, to], P.poor, P.rich, pv[j])
    })
    link(a, hops)
    pa.push(a)
  }
  link(rh, pa)

  // systemic veins back to the right atrium
  const ivc = line('ivc')
  const uRV = (ivc.nearestU(line('renalVeinRight').end) + ivc.nearestU(line('renalVeinLeft').end)) / 2
  const uJ = ivc.nearestU(new THREE.Vector3(...IVC_JUNCTION))
  const ivcHigh = push(ivc.slice(uRV, 1), P.poor, { speed: 1.2 })
  link(ivcHigh, [ivcIn])
  const ivcLow = push(ivc.slice(0, uRV), P.poor, { speed: 1.2 })
  link(ivcLow, [ivcHigh])
  const svc = line('svc')
  const brachio = (side: 'Right' | 'Left') => {
    const i = push(Path3.concat([line(`brachioVein${side}`), svc]), P.poor)
    link(i, [svcIn])
    return i
  }
  const brR = brachio('Right'), brL = brachio('Left')
  const iliac = (side: 'Right' | 'Left') => {
    const i = push(Path3.concat([line(`iliacVein${side}`), Path3.fromPoints([line(`iliacVein${side}`).end, ivc.start], 0.07)]), P.poor, { speed: 1.2 })
    link(i, [ivcLow])
    return i
  }
  const ilR = iliac('Right'), ilL = iliac('Left')
  const renalV = (side: 'Right' | 'Left') => {
    const i = push(Path3.concat([line(`renalVein${side}`), Path3.fromPoints([line(`renalVein${side}`).end, ivc.at(uRV, new THREE.Vector3())], 0.03)]), P.poor)
    link(i, [ivcHigh])
    return i
  }
  const rvR = renalV('Right'), rvL = renalV('Left')

  // the gut's blood goes through the liver first (portal route) and joins the IVC under the heart
  const hv0 = hepaticVeins()[0]
  const toHeart = push(Path3.concat([hv0, ivc.slice(uJ, 1)]), P.poor)
  link(toHeart, [ivcIn])
  const tip0 = portalBranches()[0].end
  const liverBed = push(Path3.spline([tip0, tip0.clone().lerp(hv0.start, 0.5).add(new THREE.Vector3(0.05, 0.03, 0.06)), hv0.start], 0.05, 0.02), P.poor, { speed: 0.4, spread: 0.9, size: 0.75 })
  link(liverBed, [toHeart])
  const smv = smvTrunk()
  const portalIn = push(Path3.concat([smv.slice(0.2, 1), portalTrunk(), portalBranches()[0]]), P.poor)
  link(portalIn, [liverBed])

  // systemic arteries: aortic root -> arch branches / descending aorta and its branches
  const R = line('aortaToRightIliac'), L = line('aortaToLeftIliac')
  const uSMA = R.nearestU(line('smaStub').start)
  const uRL = R.nearestU(line('renalArteryLeft').start)
  const uRR = R.nearestU(line('renalArteryRight').start)
  let uBifL = 0.85
  const tmp = new THREE.Vector3()
  for (let u = 0.7; u < 1; u += 0.005) {
    L.at(u, tmp)
    if (R.at(R.nearestU(tmp), new THREE.Vector3()).distanceTo(tmp) > 0.03) {
      uBifL = u
      break
    }
  }
  const uBifR = R.nearestU(L.at(uBifL, tmp))
  const fast = { speed: 1.5 }
  const D1 = push(R.slice(0, uSMA), P.rich, fast)
  const D2 = push(R.slice(uSMA, uRL), P.rich, fast)
  const D3 = push(R.slice(uRL, uRR), P.rich, fast)
  const D4 = push(R.slice(uRR, uBifR), P.rich, fast)
  const legR = push(R.slice(uBifR, 1), P.rich, fast)
  const legL = push(L.slice(uBifL, 1), P.rich, fast)
  const art = (name: string) => push(line(name), P.rich, fast)
  const carR = art('aortaToRightCarotid'), carL = art('aortaToLeftCarotid')
  const subR = art('aortaToRightSubclavian'), subL = art('aortaToLeftSubclavian')
  const renR = art('renalArteryRight'), renL = art('renalArteryLeft')
  const gut = push(Path3.concat([line('smaStub'), smaExtension()]), P.rich, fast)
  link(lh, [carR, carL, subR, subL, D1], [0.07, 0.07, 0.06, 0.06, 0.74])
  link(D1, [gut, D2], [0.25, 0.49])
  link(D2, [renL, D3], [0.1, 0.39])
  link(D3, [renR, D4], [0.1, 0.29])
  link(D4, [legR, legL])

  // capillary beds in the tissues (oxygen handed over: bright -> dark)
  const end = (i: number) => segs[i].path.end
  const start = (i: number) => segs[i].path.start
  for (const [car, br, sx] of [[carR, brR, -1], [carL, brL, 1]] as const)
    link(car, [bed([end(car), [sx * 0.22, 3.3, 0.15], [sx * 0.12, 4.15, 0], [sx * 0.3, 3.3, -0.15], start(br)], P.rich, P.poor, br)])
  for (const [sub, br, sx] of [[subR, brR, -1], [subL, brL, 1]] as const)
    link(sub, [bed([end(sub), [sx * 1.35, 1.75, 0.0], [sx * 1.5, 1.2, 0.05], [sx * 1.1, 1.6, 0.15], start(br)], P.rich, P.poor, br)])
  for (const [leg, il, sx] of [[legR, ilR, -1], [legL, ilL, 1]] as const)
    link(leg, [bed([end(leg), [sx * 0.45, -3.2, 0.15], [sx * 0.42, -3.85, 0.0], [sx * 0.33, -3.2, -0.12], start(il)], P.rich, P.poor, il)])
  for (const [ren, rv] of [[renR, rvR], [renL, rvL]] as const) {
    const a = end(ren), b = start(rv)
    const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(Math.sign(a.x) * 0.14, -0.1, -0.04))
    link(ren, [bed([a, mid, b], P.rich, P.poor, rv)])
  }
  {
    const a = end(gut), b = smv.at(0.2, new THREE.Vector3())
    link(gut, [bed([a, [-0.1, -1.95, 0.5], [0.15, -1.6, 0.55], [-0.05, -1.35, 0.5], b], P.rich, P.poor, portalIn)])
  }

  return { segs, starts: [rh, lh, ivcHigh, D1] }
}

/** urine: renal arteries -> filtering in the kidney -> ureters -> bladder */
function urine(): FlowDef {
  const P = BLOOD
  const segs: FlowSeg[] = []
  const starts: number[] = []
  for (const side of ['Right', 'Left'] as const) {
    const artery = line(`renalArtery${side}`)
    const ureter = line(`ureter${side}`)
    const u = segs.push({ path: ureter, color: P.urine, spread: 0.4, speed: 1.4 }) - 1
    const hops: number[] = []
    for (let k = 0; k < 3; k++) {
      const a = artery.end, b = ureter.start
      const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(Math.sign(a.x) * 0.14, (k - 1) * 0.16, -0.05))
      hops.push(segs.push({ path: Path3.spline([a, mid, b], 0.03, 0.012), next: [u], color: [P.rich, P.urine], spread: 0.6, speed: 0.4 }) - 1)
    }
    starts.push(segs.push({ path: artery, next: hops, color: P.rich, spread: 0.4 }) - 1)
  }
  return { segs, starts }
}

/** breathing: oxygen down the airways into the lungs, carbon dioxide back out */
const airway = (tip: THREE.Vector3) => {
  const sx = Math.sign(tip.x)
  return Path3.spline([[0, 2.62, 0.12], [0, 2.1, 0.06], [0, 1.6, -0.02], [sx * 0.3, 1.42, -0.08], tip.clone().lerp(new THREE.Vector3(sx * 0.3, 1.42, -0.08), 0.35), tip], 0.03, 0.02)
}
function oxygenIn(): FlowDef {
  return { segs: lungUnits().map((u) => ({ path: airway(u.tip), color: BLOOD.o2, spread: 0.7 })) }
}
function co2Out(): FlowDef {
  return { segs: lungUnits().map((u) => ({ path: airway(u.tip).reversed(), color: BLOOD.co2, spread: 0.7 })) }
}

export const BLOOD_FLOWS: Record<string, () => FlowDef> = { portal, bileWaste, renalWaste, circulation, urine, oxygenIn, co2Out }
