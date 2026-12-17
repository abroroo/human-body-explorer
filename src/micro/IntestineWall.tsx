import { useMemo } from 'react'
import * as THREE from 'three'
import { Path3 } from '../core/paths'
import { ParticleFlow, type FlowSeg } from '../particles/ParticleFlow'
import { microMat, rng, useDispose, useFadeIn, useMicroAnchors, WALL_AT } from './common'

/**
 * An opened section of small-intestine wall (the back half of a short tube, axis along x).
 * Inside: circular folds covered in a velvet of villi. The cut faces show the layers:
 * mucosa, submucosa with blood and lymph vessels, circular and longitudinal muscle, serosa.
 */
const L = 1.7
const R0 = 0.5
const P = 0.24 // fold spacing
const LAYERS = [
  { r: 0.54, color: '#e8a19e' }, // mucosa
  { r: 0.62, color: '#f3d8cc' }, // submucosa
  { r: 0.7, color: '#c45b5f' }, // circular muscle
  { r: 0.75, color: '#a94a58' }, // longitudinal muscle
  { r: 0.77, color: '#efe2da' }, // serosa
]
const fold = (x: number) => 0.13 * Math.max(0, Math.sin((2 * Math.PI * (x + 0.06)) / P)) ** 4
const rIn = (x: number) => R0 - fold(x)
const T0 = Math.PI, T1 = 2 * Math.PI // back half of the tube (z <= 0), opened toward +z

function innerSurface(r: (x: number) => number, nx = 170, nt = 56) {
  const pos: number[] = [], idx: number[] = []
  for (let i = 0; i <= nx; i++) {
    const x = -L / 2 + (L * i) / nx
    const rr = r(x)
    for (let j = 0; j <= nt; j++) {
      const t = T0 + ((T1 - T0) * j) / nt
      pos.push(x, rr * Math.cos(t), rr * Math.sin(t))
    }
  }
  const w = nt + 1
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nt; j++) {
      const a = i * w + j, b = (i + 1) * w + j, c = a + 1, d = b + 1
      idx.push(a, b, c, b, d, c)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function cutFaces() {
  const pos: number[] = [], col: number[] = []
  const c = new THREE.Color()
  const quad = (p: number[][], color: string) => {
    c.set(color)
    for (const k of [0, 1, 2, 1, 3, 2]) {
      pos.push(...p[k])
      col.push(c.r, c.g, c.b)
    }
  }
  const disc = (center: number[], u: number[], v: number[], r: number, color: string) => {
    c.set(color)
    const n = 14
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2
      const pt = (a: number) => center.map((x, k) => x + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * r)
      for (const p of [center, pt(a0), pt(a1)]) {
        pos.push(...p)
        col.push(c.r, c.g, c.b)
      }
    }
  }
  // half-annulus ends at x = +-L/2
  const nt = 56
  for (const xe of [L / 2, -L / 2]) {
    LAYERS.forEach((layer, k) => {
      const ra = k === 0 ? rIn(xe) : LAYERS[k - 1].r
      for (let j = 0; j < nt; j++) {
        const t0 = T0 + ((T1 - T0) * j) / nt, t1 = T0 + ((T1 - T0) * (j + 1)) / nt
        const P0 = [xe, ra * Math.cos(t0), ra * Math.sin(t0)], P1 = [xe, layer.r * Math.cos(t0), layer.r * Math.sin(t0)]
        const P2 = [xe, ra * Math.cos(t1), ra * Math.sin(t1)], P3 = [xe, layer.r * Math.cos(t1), layer.r * Math.sin(t1)]
        quad(xe > 0 ? [P0, P1, P2, P3] : [P1, P0, P3, P2], layer.color)
      }
    })
    // vessels cut across in the submucosa: arteries (red), veins (blue), lymph (cream)
    const s = Math.sign(xe)
    const kinds = ['#d8343c', '#4a62c4', '#d8343c', '#f3ecd2', '#4a62c4']
    for (let i = 0; i < 9; i++) {
      const t = T0 + 0.22 + (i / 8) * (T1 - T0 - 0.44)
      const r = 0.58 + (i % 2) * 0.012
      disc([xe + s * 0.002, r * Math.cos(t), r * Math.sin(t)], [0, 1, 0], [0, 0, s], 0.014 - (i % 3) * 0.002, kinds[i % kinds.length])
    }
  }
  // the two long cut edges in the z = 0 plane (top y > 0, bottom y < 0)
  const nx = 170
  for (const sy of [1, -1]) {
    LAYERS.forEach((layer, k) => {
      for (let i = 0; i < nx; i++) {
        const x0 = -L / 2 + (L * i) / nx, x1 = -L / 2 + (L * (i + 1)) / nx
        const ra0 = k === 0 ? rIn(x0) : LAYERS[k - 1].r, ra1 = k === 0 ? rIn(x1) : LAYERS[k - 1].r
        const P0 = [x0, sy * ra0, 0], P1 = [x0, sy * layer.r, 0], P2 = [x1, sy * ra1, 0], P3 = [x1, sy * layer.r, 0]
        quad(sy > 0 ? [P0, P1, P2, P3] : [P1, P0, P3, P2], layer.color)
      }
    })
    // vessels running along the wall, seen lengthwise in the submucosa
    for (const [r, color] of [[0.567, '#d8343c'], [0.592, '#4a62c4']] as const) {
      quad([[-L / 2, sy * (r - 0.006), 0.002], [-L / 2, sy * (r + 0.006), 0.002], [L / 2, sy * (r - 0.006), 0.002], [L / 2, sy * (r + 0.006), 0.002]], color)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

export function IntestineWall() {
  const built = useMemo(() => {
    const rand = rng(7)
    const mucosa = innerSurface(rIn)
    const serosa = innerSurface(() => LAYERS[LAYERS.length - 1].r, 60, 40)
    const faces = cutFaces()
    // velvet of villi on the inner surface
    const villus = new THREE.ConeGeometry(1, 1, 6, 1).translate(0, 0.5, 0)
    const count = 2400
    const mats = {
      mucosa: microMat('#eaa29f', { side: THREE.DoubleSide, core: '#d9787c', coreMix: 0.35, rim: 0.2 }),
      serosa: microMat(LAYERS[4].color, { side: THREE.DoubleSide }),
      faces: microMat('#ffffff', { side: THREE.DoubleSide, vertexColors: true, rim: 0.05, roughness: 0.7 }),
      villi: microMat('#f3aca8', { core: '#e07f83', coreMix: 0.4, rim: 0.35 }),
    }
    const villi = new THREE.InstancedMesh(villus, mats.villi, count)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3()
    const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3()
    for (let i = 0; i < count; i++) {
      const x = -L / 2 + 0.015 + rand() * (L - 0.03)
      const t = T0 + 0.03 + rand() * (T1 - T0 - 0.06)
      const r = rIn(x)
      p.set(x, r * Math.cos(t), r * Math.sin(t))
      dir.set(0, -Math.cos(t), -Math.sin(t))
      q.setFromUnitVectors(up, dir)
      const h = 0.035 + rand() * 0.02
      s.set(0.011, h, 0.011)
      villi.setMatrixAt(i, m.compose(p, q, s))
    }
    villi.instanceMatrix.needsUpdate = true
    villi.computeBoundingSphere()

    // food particles drifting along the lumen
    const segs: FlowSeg[] = []
    for (let i = 0; i < 9; i++) {
      const y = -0.3 + rand() * 0.6, z = -0.32 + rand() * 0.34
      segs.push({
        path: Path3.fromPoints(
          [new THREE.Vector3(WALL_AT[0] - L / 2, WALL_AT[1] + y, WALL_AT[2] + z), new THREE.Vector3(WALL_AT[0] + L / 2, WALL_AT[1] + y * 0.9, WALL_AT[2] + z)],
          0.04,
        ),
        spread: 1,
      })
    }

    const at = (x: number, y: number, z: number) => new THREE.Vector3(WALL_AT[0] + x, WALL_AT[1] + y, WALL_AT[2] + z)
    // a fold crest near x = -0.25 and a valley between folds near x = 0.36
    const crest = Math.round((-0.3 + 0.06) / P - 0.25) * P + P / 4 - 0.06
    const valley = 0.75 * P - 0.06 + P
    const anchors = {
      mFolds: at(crest, 0, -(R0 - 0.12)),
      mVilliCoat: at(valley, R0 * Math.cos(1.3 * Math.PI), R0 * Math.sin(1.3 * Math.PI)),
      mVessels: at(L / 2, 0.585 * Math.cos(1.82 * Math.PI), 0.585 * Math.sin(1.82 * Math.PI)),
      mMuscle: at(L / 2, 0.7 * Math.cos(1.62 * Math.PI), 0.7 * Math.sin(1.62 * Math.PI)),
    }
    return { mucosa, serosa, faces, villi, villus, mats, segs, anchors }
  }, [])

  const matList = useMemo(() => Object.values(built.mats), [built])
  useFadeIn(matList)
  useDispose(useMemo(() => [built.mucosa, built.serosa, built.faces, built.villus, ...matList], [built, matList]))
  useMicroAnchors(built.anchors)
  const palette = useMemo(() => ['#ffd24a', '#c58cff', '#fff07a', '#f0b27a'].map((c) => new THREE.Color(c)), [])

  return (
    <group>
      <group position={WALL_AT}>
        <mesh geometry={built.mucosa} material={built.mats.mucosa} />
        <mesh geometry={built.serosa} material={built.mats.serosa} />
        <mesh geometry={built.faces} material={built.mats.faces} />
        <primitive object={built.villi} />
      </group>
      <ParticleFlow
        segs={built.segs}
        count={45}
        size={0.014}
        speed={0.12}
        prewarm
        fadeIn
        kinds={palette.map(() => 1)}
        colorFn={(_s, _u, k, out) => out.copy(palette[k])}
      />
    </group>
  )
}
