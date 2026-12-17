import * as THREE from 'three'
import { line } from '../core/centerlines'
import { Path3 } from '../core/paths'
import type { Vec3 } from '../core/types'
import type { FlowSeg } from '../particles/ParticleFlow'
import { pregnancyLayout } from '../pregnancy/layout'
import { BABY_PARTS } from '../shared/types'
import { hepaticVeins, IVC_JUNCTION, ivcToRA, leftHeart, pvToLA, rightHeart, svcToRA } from '../systems/circulatory/routes'
import { flow, registerFlow, type FlowDef } from '../tours/flows'
import { lungUnits } from '../tours/flowsBlood'
import { FLOW, type BabyTarget } from './ids'

/**
 * The pregnancy route of the particle network (BUILD_PLAN 5.5), added with registerFlow (the
 * frozen flow files are untouched). Every flow here is substance-agnostic: a journey colours it
 * with the Flow effect's `palette`, one colour per substance from SUBSTANCE_INFO, so one network
 * serves every food. Week-dependent flows carry the week in their name, because flow() caches by
 * name; ensureFlow(name) builds them on demand from the name alone.
 *
 * Simplifications (listed in docs/decisions/C.md): the lymph vessels and the spiral arteries are
 * drawn from textbook anatomy, not from the model; the baby's own circulation between the
 * umbilicus and the part being built is one gentle arc (the fetal circulation is spec phase 3).
 */

const v3 = (p: Vec3) => new THREE.Vector3(p[0], p[1], p[2])

/** deterministic jitter in [-0.5, 0.5), so a route looks the same on every visit */
function jitter(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296 - 0.5
  }
}

function network() {
  const segs: FlowSeg[] = []
  const push = (s: FlowSeg) => segs.push(s) - 1
  return { segs, push }
}

/** two unit vectors spanning the plane perpendicular to n */
function planeBasis(n: THREE.Vector3): [THREE.Vector3, THREE.Vector3] {
  const a = Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)
  const t1 = a.cross(n).normalize()
  const t2 = n.clone().cross(t1).normalize()
  return [t1, t2]
}

// ---------------------------------------------------------------------------------------------
// maternal side: aorta -> uterine arteries -> placental bed
// ---------------------------------------------------------------------------------------------

let bifurcationMemo: [number, number] | null = null

/** arc-length fraction where the right [0] and left [1] aorta-to-iliac centerlines part */
export function aorticBifurcation(): [number, number] {
  if (bifurcationMemo) return bifurcationMemo
  const R = line('aortaToRightIliac'), L = line('aortaToLeftIliac')
  const p = new THREE.Vector3(), q = new THREE.Vector3()
  let uL = 0.85
  for (let u = 0.7; u < 1; u += 0.005) {
    L.at(u, p)
    if (R.at(R.nearestU(p), q).distanceTo(p) > 0.03) {
      uL = u
      break
    }
  }
  bifurcationMemo = [R.nearestU(L.at(uL, p)), uL]
  return bifurcationMemo
}

/**
 * Branches of the abdominal aorta above the pelvis (centerline, share of the passing particles that
 * turn off). Drawn fainter and ending in their organs, so the uterine arteries read as one branch
 * among several. Shares are illustrative, not measured flows.
 */
export const AORTA_BRANCHES: readonly { line: string; share: number }[] = [
  { line: 'celiac', share: 0.08 },
  { line: 'smaStub', share: 0.1 },
  { line: 'renalArteryLeft', share: 0.1 },
  { line: 'renalArteryRight', share: 0.1 },
]
/** At each common iliac artery, the share that turns into the uterine artery; the rest goes on down the leg. */
export const TO_UTERUS = 0.4

/**
 * aortic root -> aorta (its branches to the gut and kidneys turning off) -> common iliac ->
 * uterine artery -> spiral arteries opening into the placenta; the rest down the legs
 */
export function uterineFlow(week: number): FlowDef {
  const L = pregnancyLayout(week)
  const lines = [line('aortaToRightIliac'), line('aortaToLeftIliac')]
  const bif = aorticBifurcation()
  const { segs, push } = network()
  const c = v3(L.placenta.center)
  const n = v3(L.placenta.normal).normalize()
  const [t1, t2] = planeBasis(n)
  const r = L.placenta.radius
  const rnd = jitter(11)
  const d = new THREE.Vector3()

  /** a few spiral arteries fanning over the placental bed on the side the artery arrives from */
  const spirals = (artery: Path3, side: number) => {
    const end = artery.end
    d.subVectors(end, c)
    const x = d.dot(t1), y = d.dot(t2)
    const base = Math.hypot(x, y) > 1e-3 ? Math.atan2(y, x) : side ? 0 : Math.PI
    const lumen = artery.radiusAt(1)
    const out: number[] = []
    for (let k = 0; k < 4; k++) {
      const a = base + ((k - 1.5) / 3) * 1.4 + rnd() * 0.2
      const rho = r * (0.22 + 0.12 * k + rnd() * 0.08)
      const tip = c.clone().addScaledVector(t1, Math.cos(a) * rho).addScaledVector(t2, Math.sin(a) * rho).addScaledVector(n, r * 0.05)
      const mid = end.clone().lerp(tip, 0.5).addScaledVector(n, -r * 0.04)
      const path = Path3.spline([end, mid, tip], [lumen * 0.8, lumen * 0.45], Math.max(0.004, Math.min(0.012, r * 0.04)))
      out.push(push({ path, spread: 0.55, speed: 0.4 }))
    }
    return out
  }

  const trunks = [0, 1].map((i) => {
    const artery = L.uterineArteries[i]
    const ln = lines[i]
    const u0 = bif[i]
    // where the uterine artery leaves (at least a hair below the bifurcation, so there is a branch point)
    const u1 = Math.min(1, Math.max(u0 + 0.003, L.uterineArteryOrigins[i].u))
    const art = push({ path: artery, next: spirals(artery, i), spread: 0.5, speed: 0.7 })
    // most of the blood carries on: down the iliac artery and out toward the leg
    const end = ln.end
    const sx = Math.sign(end.x) || (i ? 1 : -1)
    const leg = Path3.spline([end, [sx * 0.38, end.y - 0.45, end.z + 0.06], [sx * 0.44, -3.3, 0.12], [sx * 0.44, -3.85, 0.08]], ln.radiusAt(1), 0.012)
    const onward = push({ path: Path3.concat([ln.slice(u1, 1), leg]), spread: 0.45, speed: 1.4 })
    return push({ path: ln.slice(u0, u1), next: [art, onward], weights: [TO_UTERUS, 1 - TO_UTERUS], spread: 0.45, speed: 1.3 })
  })

  // the aorta, cut where each branch leaves: S0 -> branch 0 | S1 -> branch 1 | ... -> the iliacs.
  // Arterial blood rushes down it (fast, so few particles linger there) and slows in the narrow
  // uterine vessels, where the camera looks.
  const R = lines[0]
  const cuts = AORTA_BRANCHES.map((b) => ({ ...b, path: line(b.line), u: R.nearestU(line(b.line).start) }))
    .filter((b) => b.u > 0 && b.u < bif[0])
    .sort((a, b) => a.u - b.u)
  let below = push({ path: R.slice(cuts.length ? cuts[cuts.length - 1].u : 0, bif[0]), next: trunks, spread: 0.45, speed: 2.4 })
  for (let k = cuts.length - 1; k >= 0; k--) {
    const branch = push({ path: cuts[k].path, spread: 0.45, speed: 1.2, size: 0.7 })
    below = push({ path: R.slice(k ? cuts[k - 1].u : 0, cuts[k].u), next: [below, branch], weights: [1 - cuts[k].share, cuts[k].share], spread: 0.45, speed: 2.4 })
  }
  return { segs, starts: [below] }
}

// ---------------------------------------------------------------------------------------------
// the baby's side: placenta -> umbilical vein -> umbilicus -> the part being built
// ---------------------------------------------------------------------------------------------

/** veins of the placenta gathering into the cord, then the umbilical vein to the umbilicus */
export function cordFlow(week: number): FlowDef {
  const L = pregnancyLayout(week)
  const cord = L.cord
  const c = v3(L.placenta.center)
  const n = v3(L.placenta.normal).normalize()
  const [t1, t2] = planeBasis(n)
  const r = L.placenta.radius
  const lumen = cord.radiusAt(0)
  const { segs, push } = network()
  const trunk = push({ path: cord, spread: 0.45, speed: 0.75 })
  const starts: number[] = []
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.4
    const tip = c.clone().addScaledVector(t1, Math.cos(a) * r * 0.62).addScaledVector(t2, Math.sin(a) * r * 0.62).addScaledVector(n, r * 0.08)
    const mid = tip.clone().lerp(cord.start, 0.5).addScaledVector(n, r * 0.06)
    const path = Path3.spline([tip, mid, cord.start], [lumen * 0.35, lumen * 0.8], Math.max(0.004, Math.min(0.012, r * 0.04)))
    starts.push(push({ path, next: [trunk], spread: 0.5, speed: 0.55 }))
  }
  return { segs, starts }
}

export const isBabyTarget = (s: string): s is BabyTarget => s === 'body' || (BABY_PARTS as readonly string[]).includes(s)

/**
 * umbilicus -> the baby's heart -> the part the baby is building (or, for 'body', out to every
 * part), as E's sentence says: the baby's own heart pumps this blood around its body.
 * Simplification: the umbilical vein, liver and ductus venosus are one arc to the heart, and the
 * fetal circulation from the heart to a part one arc more (fetal circulation is spec phase 3).
 */
export function babyFlow(week: number, target: BabyTarget): FlowDef {
  const L = pregnancyLayout(week)
  const len = L.fetus.length
  const from = v3(L.fetus.umbilicus)
  const centre = v3(L.fetus.center)
  const heart = v3(L.fetus.parts.heart)
  const lumen = Math.max(0.003, len * 0.018)
  const step = Math.max(0.003, Math.min(0.012, len * 0.02))
  const { segs, push } = network()
  const rnd = jitter(5)
  /** a gentle arc from a to b, bowed toward the middle of the baby */
  const arc = (a: THREE.Vector3, b: THREE.Vector3, r: number) => Path3.spline([a, a.clone().lerp(b, 0.5).lerp(centre, 0.3), b], r, step)

  // where the blood ends: the part, spreading a little into it; or every part of the baby
  const ends = target === 'body' ? BABY_PARTS.map((p) => v3(L.fetus.parts[p])) : [v3(L.fetus.parts[target])]
  const fan = (at: THREE.Vector3) => {
    const out: number[] = []
    for (let k = 0; k < 4; k++) {
      const tip = at.clone().add(new THREE.Vector3(rnd(), rnd(), rnd()).normalize().multiplyScalar(len * 0.06 * (0.6 + rnd() * 0.6)))
      out.push(push({ path: Path3.spline([at, at.clone().lerp(tip, 0.5), tip], lumen * 0.7, step), spread: 0.5, speed: 0.35 }))
    }
    return out
  }
  const legs = ends.flatMap((e) => {
    // a part at the heart itself takes the blood straight from it
    if (e.distanceTo(heart) < len * 0.02) return target === 'body' ? [] : fan(heart)
    return [push({ path: arc(heart, e, lumen * 0.85), next: target === 'body' ? undefined : fan(e), spread: 0.45, speed: 0.6 })]
  })
  const toHeart = push({ path: arc(from, heart, lumen), next: legs.length ? legs : undefined, spread: 0.45, speed: 0.6 })
  return { segs, starts: [toHeart] }
}

// ---------------------------------------------------------------------------------------------
// mother's gut to heart: lymph, portal and heart networks (static, displaced by fx.deform)
// ---------------------------------------------------------------------------------------------

/** cisterna chyli: right of and behind the aorta, at the level of the first lumbar vertebra */
const CISTERNA: Vec3 = [-0.05, -0.6, -0.12]
/** root of the mesentery beside the superior mesenteric artery, where intestinal lymph gathers */
const MESENTERY_ROOT: Vec3 = [0.03, -1.02, 0.14]
/** thoracic duct: up behind the aorta and the oesophagus, arching into the left venous angle */
const THORACIC_DUCT: Vec3[] = [CISTERNA, [-0.04, -0.2, -0.24], [-0.02, 0.4, -0.42], [0, 0.95, -0.62], [0.06, 1.45, -0.62], [0.12, 1.85, -0.45], [0.18, 2.12, -0.2], [0.24, 2.12, 0]]

/** lacteals of the small intestine -> intestinal lymph -> thoracic duct -> left venous angle -> SVC -> right atrium */
export function lymphFlow(): FlowDef {
  const { segs, push } = network()
  const veins = Path3.concat([line('brachioVeinLeft'), line('svc'), svcToRA()])
  const toHeart = push({ path: veins, spread: 0.35, speed: 1.4 })
  const duct = Path3.spline([...THORACIC_DUCT, line('brachioVeinLeft').start], 0.02, 0.012)
  const up = push({ path: duct, next: [toHeart], spread: 0.4, speed: 1.1 })
  const trunk = push({ path: Path3.spline([MESENTERY_ROOT, [-0.04, -0.84, 0.04], CISTERNA], 0.022, 0.012), next: [up], spread: 0.4, speed: 0.8 })
  const rnd = jitter(3)
  const root = v3(MESENTERY_ROOT)
  const starts: number[] = []
  for (const [name, count] of [['jejunum', 4], ['ileum', 5]] as const) {
    const gut = line(name)
    for (let i = 0; i < count; i++) {
      const a = gut.at((i + 0.5) / count, new THREE.Vector3())
      const mid = a.clone().lerp(root, 0.5).add(new THREE.Vector3(rnd() * 0.1, rnd() * 0.1, -0.08))
      starts.push(push({ path: Path3.spline([a, mid, root], [0.008, 0.014], 0.012), next: [trunk], spread: 0.35, speed: 0.7 }))
    }
  }
  return { segs, starts }
}

/** share of particles that stay in the liver (its dead-end branches) instead of travelling on */
const LIVER_KEEPS = 0.12

/**
 * The legacy portal network (gut veins -> portal vein -> liver -> hepatic veins -> IVC), without
 * its own colours: in a journey most particles travel on, a few stay in the liver (E's liver
 * sentence: it stores, processes and sends out). The same share for every substance: which
 * nutrient the liver keeps is not claimed.
 */
export function portalJourneyFlow(): FlowDef {
  const base = flow('portal')
  const segs = base.segs
  const weights = new Map<number, number[]>()
  segs.forEach((s, i) => {
    const next = s.next
    if (!next || next.length < 2 || next.every((j) => segs[j].next?.length)) return
    const on = next.filter((j) => segs[j].next?.length).length
    const kept = next.length - on
    weights.set(i, next.map((j) => (segs[j].next?.length ? (1 - LIVER_KEEPS) / on : LIVER_KEEPS / kept)))
  })
  return { segs, starts: base.starts, startWeights: base.startWeights, route: (seg) => weights.get(seg) }
}

let heartMemo: { segs: FlowSeg[]; fromLiver: number[]; atrium: number } | null = null

/** hepatic veins -> IVC -> right heart -> lungs -> left heart -> descending aorta (ends below the diaphragm) */
function heartNetwork() {
  if (heartMemo) return heartMemo
  const { segs, push } = network()
  const R = line('aortaToRightIliac')
  const down = push({ path: R.slice(0, R.nearestU(new THREE.Vector3(0.11, -0.25, -0.11))), spread: 0.45, speed: 1.6 })
  const lh = push({ path: leftHeart(), next: [down], spread: 0.5, speed: 0.8 })
  const pv = [...Array(16)].map((_, i) => push({ path: Path3.concat([line(`pulmVein${i}`), pvToLA(i)]), next: [lh], spread: 0.45 }))
  const pa = lungUnits().map((u) => {
    const hops = u.veins.map((j) => {
      const to = line(`pulmVein${j}`).start
      const mid = u.tip.clone().lerp(to, 0.5).add(new THREE.Vector3(Math.sign(u.tip.x) * 0.08, 0.04, 0.02))
      return push({ path: Path3.spline([u.tip, mid, to], 0.05, 0.02), next: [pv[j]], spread: 0.9, speed: 0.4, size: 0.75 })
    })
    return push({ path: line(`pulmArtery${u.artery}`), next: hops, spread: 0.45 })
  })
  const atrium = push({ path: rightHeart(), next: pa, spread: 0.5, speed: 0.8 })
  const ivc = line('ivc')
  const uJ = ivc.nearestU(v3(IVC_JUNCTION))
  const ivcUp = Path3.concat([ivc.slice(uJ, 1), ivcToRA()])
  const fromLiver = hepaticVeins().map((h) => push({ path: Path3.concat([h, ivcUp]), next: [atrium], spread: 0.45 }))
  heartMemo = { segs, fromLiver, atrium }
  return heartMemo
}

export const heartFlow = (): FlowDef => {
  const h = heartNetwork()
  return { segs: h.segs, starts: h.fromLiver }
}

export const heartFromAtriumFlow = (): FlowDef => {
  const h = heartNetwork()
  return { segs: h.segs, starts: [h.atrium] }
}

// ---------------------------------------------------------------------------------------------
// registration
// ---------------------------------------------------------------------------------------------

const STATIC: Record<string, () => FlowDef> = {
  [FLOW.lymph]: lymphFlow,
  [FLOW.portal]: portalJourneyFlow,
  [FLOW.heart]: heartFlow,
  [FLOW.heartFromAtrium]: heartFromAtriumFlow,
}
for (const [name, make] of Object.entries(STATIC)) registerFlow(name, make)

const registered = new Set(Object.keys(STATIC))

const BUILDERS: [RegExp, (m: RegExpMatchArray) => (() => FlowDef) | null][] = [
  [/^preg:uterine@w(\d+)$/, (m) => () => uterineFlow(Number(m[1]))],
  [/^preg:cord@w(\d+)$/, (m) => () => cordFlow(Number(m[1]))],
  [/^preg:baby@w(\d+):(\w+)$/, (m) => (isBabyTarget(m[2]) ? () => babyFlow(Number(m[1]), m[2] as BabyTarget) : null)],
]

/**
 * Makes a flow of this module available to flow(name). The name encodes every input, so the
 * factory is rebuilt from it (also after a reload). Idempotent. False for names it does not own.
 */
export function ensureFlow(name: string): boolean {
  if (registered.has(name)) return true
  for (const [re, build] of BUILDERS) {
    const m = name.match(re)
    const make = m && build(m)
    if (make) {
      registerFlow(name, make)
      registered.add(name)
      return true
    }
  }
  return false
}
