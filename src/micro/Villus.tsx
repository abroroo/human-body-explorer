import { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { tubeGeometry } from '../core/geometry'
import { Path3 } from '../core/paths'
import { ParticleFlow, type FlowSeg } from '../particles/ParticleFlow'
import { microMat, rng, useDispose, useFadeIn, useMicroAnchors, VILLUS_AT } from './common'
import { villusProfile } from './VilliField'

/**
 * One villus, cut open at the front. Its surface is a single layer of cells (enterocytes) with a
 * brush border of microvilli; inside run blood capillaries (arteriole up one side, a net of loops,
 * venule down the other) and the central lacteal, a blind-ended lymph vessel.
 * Optional particle routes show sugars and amino acids crossing the cells into the capillaries,
 * and fats, packed into chylomicrons, entering the lacteal.
 */
const H = 1.6
const R = 0.3
const CUT = 1.05 // half-angle of the front cutaway (radians, around +z)
const CELL_D = 0.09 // cell height (radial)
const A = 1.85 // angle of the arteriole (≈106°), the venule mirrors it
const V = Math.PI * 2 - A
const TOP = 1.28 // where the capillary net meets the loop over the tip
const ARC_H = [0.3, 0.5, 0.7, 0.9, 1.1] // heights of the capillary arcs

const O = new THREE.Vector3(...VILLUS_AT)
/** local cylindrical coords -> world point */
const pt = (r: number, phi: number, h: number) => new THREE.Vector3(r * Math.sin(phi), h, r * Math.cos(phi)).add(O)
const radiusAt = (h: number) => (h <= H - R ? R * (1 + 0.12 * Math.exp(-h / 0.08)) : Math.sqrt(Math.max(0, R * R - (h - (H - R)) ** 2)))
/**
 * The villus' shape, exported so overlays drawn over this scene (the journeys' coloured particles)
 * line up with it: read these instead of copying them.
 */
export const VILLUS_SHAPE = { H, R, CUT, CELL_D, A, V, TOP, ARC_H } as const
export { pt as villusPoint, radiusAt as villusRadiusAt }

/** The vessels this scene draws, in world space. */
export interface VillusVessels {
  /** up one side, from the base to the net */
  arteriole: Path3
  /** down the other side, from the net to the base */
  venule: Path3
  /** the loop over the tip, arteriole to venule */
  tipLoop: Path3
  /** capillary arcs across the back, at ARC_H, arteriole to venule */
  arcs: Path3[]
  /** central lymph vessel, from its blind top down to the base */
  lacteal: Path3
}

let vessels: VillusVessels | null = null

/** Built once and shared (paths are never mutated); the scene below draws exactly these. */
export function villusVessels(): VillusVessels {
  if (vessels) return vessels
  const arteriole = Path3.spline([pt(0.12, A, 0), pt(0.15, A, 0.4), pt(0.17, A, 0.9), pt(0.17, A, TOP)], [0.022, 0.016], 0.01)
  const venule = Path3.spline([pt(0.17, V, TOP), pt(0.17, V, 0.9), pt(0.15, V, 0.4), pt(0.12, V, 0)], [0.016, 0.024], 0.01)
  const tipLoop = Path3.spline([pt(0.17, A, TOP), pt(0.16, A + 0.45, 1.43), pt(0.12, Math.PI, 1.5), pt(0.16, V - 0.45, 1.43), pt(0.17, V, TOP)], 0.011, 0.01)
  const arcs = ARC_H.map((h, i) => {
    const ctrl: THREE.Vector3[] = []
    for (let k = 0; k <= 6; k++) {
      const phi = A + ((V - A) * k) / 6
      ctrl.push(pt(k === 0 || k === 6 ? 0.17 : 0.205 + 0.01 * Math.sin(k * 1.7 + i), phi, h + 0.035 * Math.sin(k * 2.1 + i) - (0.05 * k) / 6))
    }
    return Path3.spline(ctrl, 0.008, 0.01)
  })
  const lacteal = Path3.spline([pt(0, 0, 1.22), pt(0.01, 0.5, 0.8), pt(0, 0, 0.35), pt(0, 0, 0)], 0.05, 0.01)
  vessels = { arteriole, venule, tipLoop, arcs, lacteal }
  return vessels
}

const inCut = (phi: number) => {
  const a = Math.atan2(Math.sin(phi), Math.cos(phi))
  return Math.abs(a) < CUT
}

function stripeTexture() {
  const w = 20
  const data = new Uint8Array(w * 4)
  for (let i = 0; i < w; i++) {
    const v = i % 2 ? 150 : 255
    data.set([v, v, v, 255], i * 4)
  }
  const t = new THREE.DataTexture(data, w, 1)
  t.magFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

interface Rings {
  h: number
  r: number
  /** outward normal in (radial, up) */
  nr: number
  ny: number
  /** cell height along the surface */
  len: number
}

function cellRings(): Rings[] {
  const rings: Rings[] = []
  const step = 0.075
  for (let h = 0.06; h < H - R; h += step) rings.push({ h, r: radiusAt(h), nr: 1, ny: 0, len: step })
  const nDome = 6
  for (let i = 0; i < nDome; i++) {
    const a = ((i + 0.5) / nDome) * (Math.PI / 2) * 0.92
    rings.push({ h: H - R + R * Math.sin(a), r: R * Math.cos(a), nr: Math.cos(a), ny: Math.sin(a), len: ((R * Math.PI) / 2 / nDome) * 0.95 })
  }
  return rings
}

export function Villus({ absorb }: { absorb: ('blood' | 'fat')[] }) {
  const built = useMemo(() => {
    const rand = rng(23)
    const stripes = stripeTexture()
    const mats = {
      cell: microMat('#f4c2b8', { rim: 0.25, roughness: 0.6 }),
      nucleus: microMat('#7d4f9e', { rim: 0.1, roughness: 0.5 }),
      brush: microMat('#ffe7df', { rim: 0.2, emissive: 0.12 }),
      core: microMat('#f3a9a4', { translucent: true, opacity: 0.2, side: THREE.DoubleSide, rim: 0.1 }),
      artery: microMat('#e0463f', { rim: 0.3, emissive: 0.12 }),
      vein: microMat('#a8344f', { rim: 0.3, emissive: 0.1 }),
      capillary: microMat('#d24a52', { rim: 0.3, emissive: 0.12 }),
      lacteal: microMat('#f6efd6', { translucent: true, opacity: 0.75, rim: 0.35, emissive: 0.15 }),
      base: microMat('#d98a8a', { vertexColors: true, rim: 0.1, roughness: 0.7 }),
      neighbours: microMat('#f0a8a3', { translucent: true, opacity: 0.22, core: '#d75f67', coreMix: 0.4, rim: 0.4 }),
    }
    mats.brush.map = stripes

    // --- the single layer of cells, with nuclei and brush border -------------------------
    const cellGeo = new RoundedBoxGeometry(1, 1, 1, 2, 0.16)
    const sphere = new THREE.SphereGeometry(1, 12, 8)
    const box = new THREE.BoxGeometry(1, 1, 1)
    const placements: { m: THREE.Matrix4; n: THREE.Matrix4; b: THREE.Matrix4 }[] = []
    const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3()
    const basis = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3()
    const rings = cellRings()
    rings.forEach((ring, k) => {
      const n = Math.max(4, Math.round((2 * Math.PI * ring.r) / 0.07))
      const w = ((2 * Math.PI * ring.r) / n) * 0.9
      for (let j = 0; j < n; j++) {
        const phi = ((j + (k % 2) * 0.5) / n) * Math.PI * 2
        if (inCut(phi)) continue
        Z.set(ring.nr * Math.sin(phi), ring.ny, ring.nr * Math.cos(phi)).normalize()
        X.set(Math.cos(phi), 0, -Math.sin(phi))
        Y.crossVectors(Z, X).normalize()
        q.setFromRotationMatrix(basis.makeBasis(X, Y, Z))
        const outer = pt(ring.r, phi, ring.h)
        const mk = (offset: number, sx: number, sy: number, sz: number) =>
          new THREE.Matrix4().compose(p.copy(outer).addScaledVector(Z, offset), q, s.set(sx, sy, sz))
        placements.push({
          m: mk(-CELL_D / 2, w, ring.len * 0.9, CELL_D),
          n: mk(-CELL_D * 0.74, 0.021, 0.03, 0.018),
          b: mk(0.007, w * 0.96, ring.len * 0.88, 0.014),
        })
      }
    })
    const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, key: 'm' | 'n' | 'b') => {
      const im = new THREE.InstancedMesh(geo, mat, placements.length)
      placements.forEach((pl, i) => im.setMatrixAt(i, pl[key]))
      im.instanceMatrix.needsUpdate = true
      im.computeBoundingSphere()
      return im
    }
    const cells = inst(cellGeo, mats.cell, 'm')
    const nuclei = inst(sphere, mats.nucleus, 'n')
    const brush = inst(box, mats.brush, 'b')

    // --- connective-tissue core (see-through jelly), cut open like the cells ----------------
    const coreProfile = villusProfile(H - 0.1, R - 0.1, 1.15)
    const core = new THREE.LatheGeometry(coreProfile, 40, CUT, Math.PI * 2 - 2 * CUT).translate(O.x, O.y, O.z)

    // --- blood vessels (and the lacteal) ----------------------------------------------------
    const { arteriole, venule, tipLoop, arcs, lacteal } = villusVessels()
    const arcH = ARC_H
    // a few cross-links make the loops read as a net
    const links: Path3[] = []
    for (let i = 0; i < arcs.length - 1; i++)
      for (const f of [0.3, 0.62]) {
        const a0 = arcs[i].at(f + (rand() - 0.5) * 0.1, new THREE.Vector3())
        const a1 = arcs[i + 1].at(f + 0.08 + (rand() - 0.5) * 0.1, new THREE.Vector3())
        links.push(Path3.fromPoints([a0, a1], 0.006))
      }
    const vesselGeos = {
      artery: tubeGeometry(arteriole, 10),
      vein: tubeGeometry(venule, 10),
      capillary: [tipLoop, ...arcs, ...links].map((pth) => tubeGeometry(pth, 6)),
    }

    // --- central lacteal (blind-ended at the top) -------------------------------------------
    const lactealGeo = tubeGeometry(lacteal, 14, 1, true)

    // --- base and neighbouring villi for context ---------------------------------------------
    const base = new THREE.CircleGeometry(1.25, 64).rotateX(-Math.PI / 2)
    const bp = base.attributes.position
    const col: number[] = []
    for (let i = 0; i < bp.count; i++) {
      const r = Math.hypot(bp.getX(i), bp.getZ(i))
      const k = 1 - THREE.MathUtils.smoothstep(r, 0.6, 1.25)
      col.push(k, k, k)
    }
    base.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    base.translate(O.x, O.y - 0.002, O.z)
    const neighbourGeo = new THREE.LatheGeometry(villusProfile(H, R), 24)
    const neighbours = new THREE.InstancedMesh(neighbourGeo, mats.neighbours, 6)
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * 0.6 + (i / 5) * Math.PI * 0.8 + (rand() - 0.5) * 0.2
      const d = 0.95 + rand() * 0.15
      neighbours.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(d * Math.sin(a), 0, d * Math.cos(a)).add(O), q.identity(), s.set(0.9, 0.8 + rand() * 0.25, 0.8)))
    }
    neighbours.instanceMatrix.needsUpdate = true
    neighbours.computeBoundingSphere()

    // --- red blood cells moving through the capillaries -------------------------------------
    const blood: FlowSeg[] = []
    const BRIGHT = '#ff5a4f', DARK = '#c43b55'
    const artCuts = [0, ...arcH.map((h) => arteriole.nearestU(pt(0.17, A, h))), 1]
    const venIdx: number[] = []
    // venule pieces from each arc's end down to the base
    const arcVenU = arcs.map((a) => venule.nearestU(a.end))
    arcVenU.forEach((u) => {
      venIdx.push(blood.length)
      blood.push({ path: venule.slice(u, 1), color: DARK, spread: 0.4 })
    })
    const venFull = blood.length
    blood.push({ path: venule, color: DARK, spread: 0.4 })
    const tipIdx = blood.length
    blood.push({ path: tipLoop, color: [BRIGHT, DARK], next: [venFull], spread: 0.3, speed: 0.6 })
    const arcIdx = arcs.map((a, i) => {
      blood.push({ path: a, color: [BRIGHT, DARK], next: [venIdx[i]], spread: 0.3, speed: 0.6 })
      return blood.length - 1
    })
    const artIdx: number[] = []
    for (let i = 0; i < artCuts.length - 1; i++) {
      artIdx.push(blood.length)
      blood.push({ path: arteriole.slice(artCuts[i], artCuts[i + 1]), color: BRIGHT, spread: 0.4 })
    }
    artIdx.forEach((idx, i) => {
      if (i < arcIdx.length) {
        blood[idx].next = [arcIdx[i], artIdx[i + 1]]
        blood[idx].weights = [0.3, 0.7]
      } else blood[idx].next = [tipIdx]
    })

    // --- nutrient routes (lumen -> brush border -> through a cell -> vessel) -----------------
    const sugarSegs: FlowSeg[] = []
    const sugarRole: number[] = [] // 0 approach, 1 in cell, 2 to vessel, 3 in vessel
    const fatSegs: FlowSeg[] = []
    const fatRole: number[] = []
    const venPieces = arcs.map((_, i) => {
      sugarSegs.push({ path: blood[venIdx[i]].path, spread: 0.3 })
      sugarRole.push(3)
      return sugarSegs.length - 1
    })
    const lactealIdx: number[] = []
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1
      const phi = side * (CUT + 0.1 + rand() * 0.6)
      const h = 0.25 + rand() * 0.95
      const r = radiusAt(h)
      const out = pt(0.66, phi * 0.82, h + 0.06)
      const brushP = pt(r + 0.016, phi, h)
      const inner = pt(r - CELL_D - 0.012, phi, h)
      const approach = Path3.spline([out, out.clone().lerp(brushP, 0.6).add(new THREE.Vector3(0, 0.02, 0)), brushP], 0.02, 0.01)
      const through = Path3.fromPoints([brushP, inner], 0.01)
      // sugars / amino acids: into the nearest capillary loop, then along it to the venule
      const k = arcH.reduce((best, hh, j) => (Math.abs(hh - h) < Math.abs(arcH[best] - h) ? j : best), 0)
      const uOn = Math.min(0.92, arcs[k].nearestU(inner))
      const onArc = arcs[k].at(uOn, new THREE.Vector3())
      const a0 = sugarSegs.length
      sugarSegs.push({ path: approach, next: [a0 + 1], spread: 0.2 }, { path: through, next: [a0 + 2], spread: 0.1, speed: 0.22 })
      sugarSegs.push({ path: Path3.fromPoints([inner, onArc], 0.01), next: [a0 + 3], spread: 0.1, speed: 0.6 })
      sugarSegs.push({ path: arcs[k].slice(uOn, 1), next: [venPieces[k]], spread: 0.3 })
      sugarRole.push(0, 1, 2, 3)
      // fats: packed into chylomicrons inside the cell, then into the lacteal and down
      const lh = Math.min(h, 1.15)
      const uL = lacteal.nearestU(pt(0, 0, lh))
      const onLacteal = lacteal.at(uL, new THREE.Vector3())
      const f0 = fatSegs.length
      fatSegs.push({ path: approach, next: [f0 + 1], spread: 0.2 }, { path: through, next: [f0 + 2], spread: 0.1, speed: 0.18 })
      fatSegs.push({ path: Path3.fromPoints([inner, onLacteal], 0.01), next: [f0 + 3], spread: 0.1, speed: 0.45 })
      fatSegs.push({ path: lacteal.slice(uL, 1), spread: 0.4, speed: 0.7 })
      fatRole.push(0, 1, 2, 3)
      lactealIdx.push(f0 + 3)
    }

    const anchors = {
      mCells: pt(radiusAt(0.72), CUT + 0.32, 0.72),
      mBrush: pt(radiusAt(1.05) + 0.015, -(CUT + 0.22), 1.05),
      mCapillaries: arcs[2].at(0.5, new THREE.Vector3()),
      mLacteal: pt(0.05, 0, 0.62),
    }
    return { mats, cells, nuclei, brush, core, vesselGeos, lactealGeo, base, neighbours, blood, sugarSegs, sugarRole, fatSegs, fatRole, anchors, disposables: [stripes, cellGeo, sphere, box, core, lactealGeo, base, neighbourGeo, vesselGeos.artery, vesselGeos.vein, ...vesselGeos.capillary] }
  }, [])

  const matList = useMemo(() => Object.values(built.mats), [built])
  useFadeIn(matList, 0.9)
  useDispose(useMemo(() => [...built.disposables, ...matList], [built, matList]))
  useMicroAnchors(built.anchors)

  const nutrient = useMemo(() => [new THREE.Color('#ffd24a'), new THREE.Color('#c58cff')], [])
  const fatColors = useMemo(() => ({ drop: new THREE.Color('#ffe14d'), chylo: new THREE.Color('#fffbe8') }), [])

  return (
    <group>
      <primitive object={built.cells} />
      <primitive object={built.nuclei} />
      <primitive object={built.brush} />
      <mesh geometry={built.core} material={built.mats.core} renderOrder={5} />
      <mesh geometry={built.vesselGeos.artery} material={built.mats.artery} />
      <mesh geometry={built.vesselGeos.vein} material={built.mats.vein} />
      {built.vesselGeos.capillary.map((g, i) => (
        <mesh key={i} geometry={g} material={built.mats.capillary} />
      ))}
      <mesh geometry={built.lactealGeo} material={built.mats.lacteal} renderOrder={6} />
      <mesh geometry={built.base} material={built.mats.base} />
      <primitive object={built.neighbours} />
      <ParticleFlow segs={built.blood} count={150} size={0.017} speed={0.2} geometry="disc" prewarm fadeIn emissive={0.25} />
      {absorb.includes('blood') && (
        <ParticleFlow
          segs={built.sugarSegs}
          count={90}
          size={0.022}
          speed={0.22}
          fadeIn
          emissive={0.6}
          kinds={[1, 1]}
          colorFn={(_s, _u, k, out) => out.copy(nutrient[k])}
          sizeFn={(s) => (built.sugarRole[s] >= 2 ? 0.75 : 1)}
          renderOrder={8}
        />
      )}
      {absorb.includes('fat') && (
        <ParticleFlow
          segs={built.fatSegs}
          count={70}
          size={0.03}
          speed={0.2}
          fadeIn
          emissive={0.5}
          colorFn={(s, u, _k, out) => {
            const role = built.fatRole[s]
            if (role === 0) out.copy(fatColors.drop)
            else if (role === 1) out.copy(fatColors.drop).lerp(fatColors.chylo, u)
            else out.copy(fatColors.chylo)
          }}
          sizeFn={(s, u) => {
            const role = built.fatRole[s]
            return role === 0 ? 1 : role === 1 ? 1 - 0.3 * u : 0.7
          }}
          renderOrder={8}
        />
      )}
    </group>
  )
}
