import { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { tubeGeometry } from '../core/geometry'
import { Path3 } from '../core/paths'
import { ParticleFlow, type FlowSeg } from '../particles/ParticleFlow'
import { SUBSTANCES } from '../tours/substances'
import { microMat, rng, smooth, useDispose, useFadeIn, useMicroAnchors } from './common'
import { LOBULE_AT } from './places'

/**
 * One liver lobule, seen face-on: a hexagon of liver-cell plates (hepatocytes) radiating from a
 * central vein, with a portal triad (portal venule, hepatic arteriole, bile ductule) at each
 * corner. Blood trickles inward along the sinusoids to the central vein; bile made by the cells
 * runs the other way, outward along the canaliculi to the bile ductules.
 * With `substances`, glucose is stored, toxins and caffeine change colour as the cells process
 * them, and some processed toxin leaves in bile.
 */
const RH = 1 // hexagon circumradius
const T = 0.12 // plate thickness
const NS = 24 // sinusoids (4 per edge)
const R_IN = 0.15 // radius of the central vein
const Z_FLOW = 0.045 // depth of the blood paths (in front of the plate middle, so they show)

const O = new THREE.Vector3(...LOBULE_AT)
const corner = (k: number) => {
  const a = Math.PI / 6 + (k * Math.PI) / 3
  return new THREE.Vector2(Math.cos(a) * RH, Math.sin(a) * RH)
}
/** point on the hexagon perimeter, s in [0, 6) (integer = corner) */
const perim = (s: number) => {
  const k = Math.floor(s) % 6
  return corner(k).lerp(corner(k + 1), s - Math.floor(s))
}
const v3 = (p: THREE.Vector2, z: number) => new THREE.Vector3(p.x, p.y, z)

export function LiverLobule({ substances }: { substances: boolean }) {
  const built = useMemo(() => {
    const rand = rng(41)
    const mats = {
      backing: microMat('#b0394a', { vertexColors: true, rim: 0, roughness: 0.8, emissive: 0.14, side: THREE.DoubleSide }),
      cell: microMat('#d99573', { rim: 0.22, roughness: 0.6, emissive: 0.05 }),
      nucleus: microMat('#6c3d63', { rim: 0.05, roughness: 0.5 }),
      central: microMat('#4b63b8', { side: THREE.DoubleSide, rim: 0.3, emissive: 0.1 }),
      centralHole: microMat('#1c2246', { rim: 0, roughness: 0.9 }),
      venule: microMat('#8a64b4', { rim: 0.3, emissive: 0.12 }),
      arteriole: microMat('#d8434a', { rim: 0.3, emissive: 0.12 }),
      ductule: microMat('#5fb35a', { rim: 0.3, emissive: 0.14 }),
      canal: microMat('#8be07a', { rim: 0.2, emissive: 0.35 }),
      septum: microMat('#f0dccb', { translucent: true, opacity: 0.5, rim: 0.2 }),
    }

    // --- backing: blood-filled space behind the plates, darker toward the centre -------------
    const backing = new THREE.BufferGeometry()
    {
      // rings of vertices around the centre, for a smooth radial gradient
      const pos: number[] = [], col: number[] = [], idx: number[] = []
      const rings = 8
      for (let r = 0; r <= rings; r++)
        for (let k = 0; k < 60; k++) {
          const p = perim(k / 10).multiplyScalar(1.05 * (r / rings))
          pos.push(p.x, p.y, -T / 2 - 0.01)
          const g = 0.7 + 0.3 * (r / rings)
          col.push(g, g, g)
        }
      for (let r = 0; r < rings; r++)
        for (let k = 0; k < 60; k++) {
          const a = r * 60 + k, b = r * 60 + ((k + 1) % 60), c = a + 60, d = b + 60
          idx.push(a, b, d, a, d, c)
        }
      backing.setIndex(idx)
      backing.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      backing.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
      backing.computeVertexNormals()
      backing.translate(O.x, O.y, O.z)
    }

    // --- sinusoids (radial blood channels) and the cords of cells between them --------------
    const sinStart: number[] = [] // perimeter parameter of each sinusoid
    for (let j = 0; j < NS; j++) sinStart.push((j + 0.5) / (NS / 6))
    const wobble = (j: number) => (r: number) => 0.025 * Math.sin(r * 9 + j * 1.7)
    /** a point at radius fraction f (1 = perimeter, 0 = centre) along sinusoid / cord with perimeter parameter s */
    const radial = (s: number, f: number, j: number) => {
      const p = perim(s)
      const r = p.length()
      const dir = p.clone().normalize()
      const rr = R_IN + (r - R_IN) * f
      const side = new THREE.Vector2(-dir.y, dir.x).multiplyScalar(wobble(j)(rr) * f)
      return dir.multiplyScalar(rr).add(side)
    }

    const cellGeo = new RoundedBoxGeometry(1, 1, 1, 2, 0.2)
    const sphere = new THREE.SphereGeometry(1, 10, 8)
    const cellMs: THREE.Matrix4[] = []
    const nucMs: THREE.Matrix4[] = []
    const cellCols: THREE.Color[] = []
    const q = new THREE.Quaternion(), s3 = new THREE.Vector3()
    const cordPaths: Path3[] = []
    const cellSpots: THREE.Vector3[][] = []
    for (let j = 0; j < NS; j++) {
      const sc = (j + 1) / (NS / 6) // cord sits between sinusoids j and j+1 (on the perimeter, s at cell boundary)
      const spots: THREE.Vector3[] = []
      const p0 = perim(sc), r0 = p0.length()
      const spacing = (6 * RH) / NS // distance between sinusoids along the perimeter
      let fMin = 1
      for (let r = r0 - 0.05; r > R_IN + 0.05; r -= 0.09) {
        const f = (r - R_IN) / (r0 - R_IN)
        const gap = spacing * (r / r0)
        const w = Math.min(0.17, gap - 0.035)
        if (w < 0.035) break
        const c = radial(sc, f, j + 0.5)
        const a = radial(sc, Math.min(1, f + 0.02), j + 0.5)
        const ang = Math.atan2(a.y - c.y, a.x - c.x)
        q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), ang)
        s3.set(0.088, w, T)
        const pos = v3(c, 0).add(O)
        cellMs.push(new THREE.Matrix4().compose(pos, q, s3))
        const t = 0.9 + rand() * 0.2
        cellCols.push(new THREE.Color(t, t * (0.96 + rand() * 0.06), t))
        nucMs.push(new THREE.Matrix4().compose(pos.clone().add(new THREE.Vector3(0, 0, T / 2)), q, s3.set(0.022, 0.022, 0.012)))
        spots.push(pos)
        fMin = f
      }
      // the canaliculus starts blind at the innermost cell and runs out along the middle of the cord
      const ctrl: THREE.Vector3[] = []
      for (let f = 1; f > fMin - 0.03; f -= 0.08) ctrl.push(v3(radial(sc, f, j + 0.5), T / 2 + 0.004).add(O))
      cordPaths.push(Path3.spline(ctrl, 0.006, 0.02))
      cellSpots.push(spots)
    }
    const cells = new THREE.InstancedMesh(cellGeo, mats.cell, cellMs.length)
    cellMs.forEach((mm, i) => {
      cells.setMatrixAt(i, mm)
      cells.setColorAt(i, cellCols[i])
    })
    const nuclei = new THREE.InstancedMesh(sphere, mats.nucleus, nucMs.length)
    nucMs.forEach((mm, i) => nuclei.setMatrixAt(i, mm))
    for (const im of [cells, nuclei]) {
      im.instanceMatrix.needsUpdate = true
      im.computeBoundingSphere()
    }

    // --- bile canaliculi: thin green lines along the middle of each cord, to the nearest corner ---
    const ductAt = (k: number) => {
      const c = corner(k), dir = c.clone().normalize(), tan = new THREE.Vector2(-dir.y, dir.x)
      return { venule: c.clone().addScaledVector(dir, 0.02), arteriole: c.clone().addScaledVector(tan, 0.11).addScaledVector(dir, -0.02), ductule: c.clone().addScaledVector(tan, -0.1).addScaledVector(dir, -0.02) }
    }
    const canalOut: Path3[] = [] // centre -> perimeter -> along edge -> bile ductule
    cordPaths.forEach((cp, j) => {
      const sc = (j + 1) / (NS / 6)
      const k = Math.round(sc) % 6 // nearest corner
      const d = ductAt(k).ductule
      const end = cp.start.clone() // cord path runs perimeter -> centre; start is the perimeter end
      const toDuct = Path3.spline([end, v3(perim(sc).lerp(d, 0.5).multiplyScalar(0.97), T / 2 + 0.004).add(O), v3(d, T / 2 + 0.004).add(O)], 0.006, 0.02)
      canalOut.push(Path3.concat([cp.reversed(), toDuct]))
    })
    const canalGeos = canalOut.map((p) => tubeGeometry(p, 5))

    // --- central vein and the six portal triads ----------------------------------------------
    const centralGeo = new THREE.CylinderGeometry(R_IN, R_IN, T + 0.3, 28, 1, true).rotateX(Math.PI / 2).translate(O.x, O.y, O.z - 0.12)
    const holeGeo = new THREE.CircleGeometry(R_IN * 0.98, 28).translate(O.x, O.y, O.z - T / 2 + 0.005)
    const triad: { venule: THREE.BufferGeometry[]; arteriole: THREE.BufferGeometry[]; ductule: THREE.BufferGeometry[] } = { venule: [], arteriole: [], ductule: [] }
    const tubeAlongZ = (p: THREE.Vector2, r: number) => new THREE.CylinderGeometry(r, r, T + 0.06, 16).rotateX(Math.PI / 2).translate(p.x + O.x, p.y + O.y, O.z)
    for (let k = 0; k < 6; k++) {
      const d = ductAt(k)
      triad.venule.push(tubeAlongZ(d.venule, 0.075))
      triad.arteriole.push(tubeAlongZ(d.arteriole, 0.035))
      triad.ductule.push(tubeAlongZ(d.ductule, 0.032))
    }
    // faint connective-tissue outline of the lobule
    const septumGeo = tubeGeometry(Path3.fromPoints([...Array(61)].map((_, i) => v3(perim(i / 10).multiplyScalar(1.03), 0).add(O)), 0.01), 6)

    // --- particle network ---------------------------------------------------------------------
    // stage: 0 = arriving, 1 = passing the cells (processing), 2 = processed, 3 = stored, 4 = bile
    const segs: FlowSeg[] = []
    const stage: number[] = []
    const push = (path: Path3, st: number, next?: number[], extra: Partial<FlowSeg> = {}) => {
      segs.push({ path, next, spread: 0.6, ...extra })
      stage.push(st)
      return segs.length - 1
    }
    const zf = Z_FLOW
    const drop = push(Path3.fromPoints([new THREE.Vector3(O.x, O.y, O.z + zf), new THREE.Vector3(O.x, O.y, O.z - 0.45)], R_IN * 0.7), 2, undefined, { spread: 0.9 })
    const ductOut: number[] = []
    for (let k = 0; k < 6; k++) {
      const d = ductAt(k).ductule
      ductOut.push(push(Path3.fromPoints([v3(d, T / 2).add(O), v3(d, -0.4).add(O)], 0.02), 4, undefined, { spread: 0.4 }))
    }
    const starts: number[] = []
    const branchAt = new Map<number, number>() // sinA index -> number of options
    const sinPaths: Path3[] = []
    for (let j = 0; j < NS; j++) {
      const sp = sinStart[j]
      const ctrl: THREE.Vector3[] = []
      for (let f = 1; f >= 0; f -= 0.1) ctrl.push(v3(radial(sp, Math.max(0, f), j), zf).add(O))
      const sin = Path3.spline(ctrl, 0.022, 0.02)
      sinPaths.push(sin)
      const toCentre = push(Path3.concat([sin.slice(0.45, 1), Path3.fromPoints([sin.end, new THREE.Vector3(O.x, O.y, O.z + zf)], 0.03)]), 1, [drop])
      // into a neighbouring cell (glucose stored as glycogen) or across to the canaliculus (bile)
      const mid = sin.at(0.45, new THREE.Vector3())
      const cord = cellSpots[j][Math.min(cellSpots[j].length - 1, 3)] ?? mid
      const store = push(Path3.spline([mid, mid.clone().lerp(cord, 0.6).setZ(O.z + 0.02), cord.clone().setZ(O.z + 0.03)], 0.01), 3, undefined, { spread: 0, speed: 0.5 })
      const cu = canalOut[j].nearestU(cord)
      const canal = push(canalOut[j].slice(cu, 1), 4, [ductOut[Math.round((j + 1) / (NS / 6)) % 6]], { spread: 0, speed: 0.7 })
      const toBile = push(Path3.spline([mid, cord.clone().setZ(O.z + T / 2 + 0.01), canalOut[j].at(cu, new THREE.Vector3())], 0.01), 1, [canal], { spread: 0, speed: 0.5 })
      const arrive = push(sin.slice(0, 0.45), 0, [toCentre, store, toBile])
      branchAt.set(arrive, 3)
      // feed: portal venule / arteriole at the nearer corner, along the edge, into the sinusoid
      const k = Math.round(sp) % 6
      const d = ductAt(k)
      const s0 = sin.start
      const via = v3(perim(sp).lerp(d.venule, 0.5).multiplyScalar(0.98), zf).add(O)
      const fromVenule = push(Path3.spline([v3(d.venule, zf).add(O), via, s0], 0.02), 0, [arrive])
      starts.push(fromVenule)
      if (j % 3 === 0) starts.push(push(Path3.spline([v3(d.arteriole, zf).add(O), via, s0], 0.015), 0, [arrive]))
    }

    const anchors = {
      lCentral: new THREE.Vector3(0, R_IN + 0.02, T / 2).add(O),
      lTriad: v3(ductAt(0).venule, T / 2 + 0.04).add(O),
      lSinusoid: sinPaths[11].at(0.35, new THREE.Vector3()),
      lHepatocytes: cellSpots[20][2].clone().setZ(O.z + T / 2),
      lBile: canalOut[4].at(0.82, new THREE.Vector3()),
    }

    return {
      mats, backing, cells, nuclei, canalGeos, centralGeo, holeGeo, triad, septumGeo,
      segs, stage, starts, branchAt, anchors,
      disposables: [backing, cellGeo, sphere, centralGeo, holeGeo, septumGeo, ...canalGeos, ...triad.venule, ...triad.arteriole, ...triad.ductule],
    }
  }, [])

  const matList = useMemo(() => Object.values(built.mats), [built])
  useFadeIn(matList, 0.9)
  useDispose(useMemo(() => [...built.disposables, ...matList], [built, matList]))
  useMicroAnchors(built.anchors)

  const paint = useMemo(() => {
    const from = SUBSTANCES.map((s) => new THREE.Color(s.color))
    const to = SUBSTANCES.map((s) => new THREE.Color(s.done ?? s.color))
    const glycogen = new THREE.Color('#fff4cf')
    return (seg: number, u: number, k: number, out: THREE.Color) => {
      const st = built.stage[seg]
      if (st === 0) out.copy(from[k])
      else if (st === 1) out.copy(from[k]).lerp(to[k], smooth(Math.min(1, u / 0.7)))
      else if (st === 3) out.copy(from[k]).lerp(glycogen, u)
      else out.copy(to[k])
    }
  }, [built])

  // which way each substance goes where a sinusoid passes the cells: [on to the centre, into a cell, into bile]
  const route = useMemo(() => {
    const W = [
      [0.55, 0.45, 0], // glucose: much is taken up and stored as glycogen
      [0.8, 0.2, 0], // amino acids: some used to build proteins
      [0.45, 0, 0.55], // toxin: changed, much of it sent out in bile
      [0.9, 0, 0.1], // caffeine: changed, mostly back into the blood (later out in urine)
    ]
    return (seg: number, kind: number) => (built.branchAt.has(seg) ? W[kind] : undefined)
  }, [built])

  return (
    <group>
      <mesh geometry={built.backing} material={built.mats.backing} />
      <primitive object={built.cells} />
      <primitive object={built.nuclei} />
      {built.canalGeos.map((g, i) => (
        <mesh key={i} geometry={g} material={built.mats.canal} />
      ))}
      <mesh geometry={built.centralGeo} material={built.mats.central} />
      <mesh geometry={built.holeGeo} material={built.mats.centralHole} />
      {built.triad.venule.map((g, i) => (
        <mesh key={`v${i}`} geometry={g} material={built.mats.venule} />
      ))}
      {built.triad.arteriole.map((g, i) => (
        <mesh key={`a${i}`} geometry={g} material={built.mats.arteriole} />
      ))}
      {built.triad.ductule.map((g, i) => (
        <mesh key={`d${i}`} geometry={g} material={built.mats.ductule} />
      ))}
      <mesh geometry={built.septumGeo} material={built.mats.septum} />
      {/* red blood cells drifting inward along every sinusoid */}
      <ParticleFlow
        segs={built.segs}
        starts={built.starts}
        count={170}
        size={0.02}
        speed={0.16}
        geometry="disc"
        prewarm
        fadeIn
        emissive={0.2}
        colorFn={(_s, _u, _k, out) => out.set('#b3313d')}
        weightsFn={(seg) => (built.branchAt.has(seg) ? [1, 0, 0] : undefined)}
        sizeFn={(seg) => (built.stage[seg] >= 3 ? 0 : 1)}
      />
      {substances && (
        <ParticleFlow
          segs={built.segs}
          starts={built.starts}
          count={140}
          size={0.022}
          speed={0.16}
          fadeIn
          emissive={0.6}
          kinds={SUBSTANCES.map((s) => s.weight)}
          colorFn={paint}
          weightsFn={route}
          sizeFn={(seg, u, k) => {
            const st = built.stage[seg]
            if (k >= 2) return st === 1 ? 1 - 0.3 * smooth(Math.min(1, u / 0.7)) : st === 0 ? 1 : 0.7
            return st === 3 ? 1 + 0.4 * u : 1
          }}
          renderOrder={8}
        />
      )}
    </group>
  )
}
