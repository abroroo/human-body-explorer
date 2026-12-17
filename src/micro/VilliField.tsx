import { useMemo } from 'react'
import * as THREE from 'three'
import { Path3 } from '../core/paths'
import { ParticleFlow, type FlowSeg } from '../particles/ParticleFlow'
import { microMat, rng, useDispose, useFadeIn, useMicroAnchors, VILLI_AT } from './common'

/** A patch of the intestinal lining: a forest of villi with crypt openings between them. */
const H = 0.42
const R = 0.048
const PATCH = 0.8
const SPACING = 0.15

export function villusProfile(h: number, r: number, base = 1.3) {
  const pts = [new THREE.Vector2(r * base, 0), new THREE.Vector2(r * 1.08, h * 0.07), new THREE.Vector2(r, h * 0.2), new THREE.Vector2(r * 0.97, h - r)]
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2)
    pts.push(new THREE.Vector2(Math.max(0.0005, r * 0.97 * Math.cos(a)), h - r + r * Math.sin(a)))
  }
  return pts
}

export function VilliField() {
  const built = useMemo(() => {
    const rand = rng(11)
    const mats = {
      base: microMat('#dc8e8e', { vertexColors: true, rim: 0.1, roughness: 0.7 }),
      villi: microMat('#f3b0ab', { core: '#d75f67', coreMix: 0.5, rim: 0.4, sway: { amp: 0.025, height: H } }),
      crypts: microMat('#5e2a3a', { rim: 0, emissive: 0, roughness: 0.9 }),
    }
    // base: a disc that darkens toward its edge, with a gentle undulation
    const base = new THREE.CircleGeometry(PATCH + 0.1, 72, 0, Math.PI * 2).rotateX(-Math.PI / 2)
    const bp = base.attributes.position
    const col: number[] = []
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i), z = bp.getZ(i), r = Math.hypot(x, z)
      bp.setY(i, 0.012 * Math.sin(x * 13) * Math.sin(z * 11))
      const k = 1 - THREE.MathUtils.smoothstep(r, PATCH * 0.7, PATCH + 0.1)
      col.push(k, k, k)
    }
    base.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    base.computeVertexNormals()

    // villi on a jittered hexagonal grid
    const villusGeo = new THREE.LatheGeometry(villusProfile(H, R), 14)
    const spots: THREE.Vector3[] = []
    const crypts: THREE.Vector3[] = []
    for (let row = -8; row <= 8; row++)
      for (let col2 = -8; col2 <= 8; col2++) {
        const x = (col2 + (row % 2 ? 0.5 : 0)) * SPACING, z = row * SPACING * 0.866
        if (Math.hypot(x, z) < PATCH) spots.push(new THREE.Vector3(x + (rand() - 0.5) * 0.04, 0, z + (rand() - 0.5) * 0.04))
        const cx = x + SPACING / 2, cz = z + SPACING * 0.29
        if (Math.hypot(cx, cz) < PATCH * 0.92) crypts.push(new THREE.Vector3(cx, 0.004, cz))
      }
    const villi = new THREE.InstancedMesh(villusGeo, mats.villi, spots.length)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3()
    const tips: THREE.Vector3[] = []
    spots.forEach((p, i) => {
      const r = Math.hypot(p.x, p.z)
      const edge = 1 - THREE.MathUtils.smoothstep(r, PATCH * 0.72, PATCH)
      const h = (0.85 + rand() * 0.3) * (0.35 + 0.65 * edge)
      e.set((rand() - 0.5) * 0.22, rand() * Math.PI, (rand() - 0.5) * 0.22)
      q.setFromEuler(e)
      // shorter villi sink into the base instead of being squashed, so every tip stays round
      const sy = 0.9 + rand() * 0.2
      const at = new THREE.Vector3(p.x, -H * sy * (1 - Math.min(1, h)), p.z)
      s.set(1, sy, 0.78)
      villi.setMatrixAt(i, m.compose(at, q, s))
      tips.push(new THREE.Vector3(0, H * sy, 0).applyQuaternion(q).add(at))
    })
    villi.instanceMatrix.needsUpdate = true
    villi.computeBoundingSphere()

    const cryptGeo = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2)
    const cryptMesh = new THREE.InstancedMesh(cryptGeo, mats.crypts, crypts.length)
    crypts.forEach((p, i) => cryptMesh.setMatrixAt(i, m.compose(p, q.identity(), s.set(0.017, 1, 0.017))))
    cryptMesh.instanceMatrix.needsUpdate = true
    cryptMesh.computeBoundingSphere()

    // digested food drifting over (and between) the villi
    const segs: FlowSeg[] = []
    const o = new THREE.Vector3(...VILLI_AT)
    for (let i = 0; i < 12; i++) {
      const y = i < 8 ? 0.48 + rand() * 0.3 : 0.18 + rand() * 0.12
      const z = -0.6 + rand() * 1.2
      segs.push({ path: Path3.fromPoints([o.clone().add(new THREE.Vector3(-0.85, y, z)), o.clone().add(new THREE.Vector3(0.85, y - 0.04, z + 0.05))], 0.05), spread: 1 })
    }

    const near = (list: THREE.Vector3[], x: number, z: number) =>
      list.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a))
    const anchors = {
      mVillus: near(tips, 0.12, 0.5).clone().add(o),
      mCrypt: near(crypts, -0.28, 0.45).clone().add(o),
    }
    return { mats, base, villi, villusGeo, cryptMesh, cryptGeo, segs, anchors }
  }, [])

  const matList = useMemo(() => Object.values(built.mats), [built])
  useFadeIn(matList)
  useDispose(useMemo(() => [built.base, built.villusGeo, built.cryptGeo, ...matList], [built, matList]))
  useMicroAnchors(built.anchors)
  const palette = useMemo(() => ['#ffd24a', '#c58cff', '#fff07a', '#f0b27a'].map((c) => new THREE.Color(c)), [])

  return (
    <group>
      <group position={VILLI_AT}>
        <mesh geometry={built.base} material={built.mats.base} />
        <primitive object={built.cryptMesh} />
        <primitive object={built.villi} />
      </group>
      <ParticleFlow
        segs={built.segs}
        count={70}
        size={0.012}
        speed={0.1}
        prewarm
        fadeIn
        kinds={palette.map(() => 1)}
        colorFn={(_s, _u, k, out) => out.copy(palette[k])}
      />
    </group>
  )
}
