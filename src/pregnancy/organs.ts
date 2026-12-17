/**
 * Moving the mother's organ meshes with the displacement field (BUILD_PLAN 5.4), for Organs.tsx.
 *
 * Each organ moves in two parts: a rigid offset (the field at its rest anchor) on the mesh
 * transform, so camera framing, labels and picking follow it; and the rest of the field
 * (squeezing, bending) in the vertex shader. The great vessels never move.
 */
import * as THREE from 'three'
import { injectShader } from '../shaders'
import { displace, GLSL_FIELD } from './field'
import { live } from './live'

/** Organs the field never moves: the aorta and venae cavae (the field is zero there anyway). */
const STILL = new Set(['aorta', 'venaCava'])
/** Far from anything the uterus pushes: skip the field's cost. */
const FAR = new Set(['mouth', 'jaw', 'pharynx'])

export const organMoves = (id: string) => !STILL.has(id) && !FAR.has(id)

export interface OrganMotion {
  id: string
  moves: boolean
  /** rest anchor (a point on the organ, as labels use) */
  rest: THREE.Vector3
  /** the rigid part of the field at this week */
  offset: THREE.Vector3
  uniforms: { uPregRigid: { value: THREE.Vector3 }; uPregOn: { value: number } }
  /** a subsample of rest vertices per mesh, for deformed bounds */
  samples: Float32Array[]
}

/** Chains the field onto an organ material (after its own waves); returns the per-organ uniforms. */
export function patchOrganMaterial(mat: THREE.Material, uniforms: OrganMotion['uniforms']) {
  const base = mat.onBeforeCompile.bind(mat)
  const baseKey = mat.customProgramCacheKey.bind(mat)
  mat.onBeforeCompile = (shader, renderer) => {
    base(shader, renderer)
    Object.assign(shader.uniforms, live.fieldUniforms, uniforms)
    shader.vertexShader = injectShader(shader.vertexShader, [
      ['#include <common>', `${GLSL_FIELD}\nuniform vec3 uPregRigid;\nuniform float uPregOn;`],
      ['#include <displacementmap_vertex>', 'if (uPregOn > 0.5) transformed = pregDisplace(transformed) - uPregRigid;'],
    ])
  }
  mat.customProgramCacheKey = () => `${baseKey()}-preg`
}

export function createOrganMotion(id: string, meshes: THREE.Mesh[], rest: THREE.Vector3): OrganMotion {
  const moves = organMoves(id)
  const uniforms = { uPregRigid: { value: new THREE.Vector3() }, uPregOn: { value: 0 } }
  if (moves) for (const m of meshes) patchOrganMaterial(m.material as THREE.Material, uniforms)
  const samples = meshes.map((m) => {
    const pos = m.geometry.attributes.position
    const step = Math.max(1, Math.floor(pos.count / 300))
    const out = new Float32Array(Math.ceil(pos.count / step) * 3)
    let k = 0
    for (let i = 0; i < pos.count; i += step) {
      out[k++] = pos.getX(i)
      out[k++] = pos.getY(i)
      out[k++] = pos.getZ(i)
    }
    return out.subarray(0, k)
  })
  return { id, moves, rest: rest.clone(), offset: new THREE.Vector3(), uniforms, samples }
}

const tmp = new THREE.Vector3()

/** Updates the rigid offset and the shader switch for the current live week. */
export function updateOrganMotion(m: OrganMotion) {
  const on = live.active && m.moves
  m.uniforms.uPregOn.value = on ? 1 : 0
  if (!on) {
    m.offset.set(0, 0, 0)
  } else {
    displace(live.field, m.rest.x, m.rest.y, m.rest.z, tmp)
    m.offset.copy(tmp).sub(m.rest)
  }
  m.uniforms.uPregRigid.value.copy(m.offset)
}

/** Replaces each mesh's bounds with the deformed ones (in the mesh's own space, i.e. minus the rigid offset). */
export function updateOrganBounds(m: OrganMotion, meshes: THREE.Mesh[]) {
  const on = live.active && m.moves
  meshes.forEach((mesh, i) => {
    const g = mesh.geometry
    const box = g.boundingBox ?? (g.boundingBox = new THREE.Box3())
    box.makeEmpty()
    const S = m.samples[i]
    for (let k = 0; k < S.length; k += 3) {
      if (on) {
        displace(live.field, S[k], S[k + 1], S[k + 2], tmp)
        tmp.sub(m.offset)
      } else tmp.set(S[k], S[k + 1], S[k + 2])
      box.expandByPoint(tmp)
    }
    const sphere = g.boundingSphere ?? (g.boundingSphere = new THREE.Sphere())
    box.getBoundingSphere(sphere)
    sphere.radius *= 1.08
  })
}
