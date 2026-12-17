import * as THREE from 'three'
import { tubeGeometry, mergeSimple } from '../../core/geometry'
import { Path3 } from '../../core/paths'
import type { ProceduralPart } from '../procedural'
import { MOUTH, pharynxPath } from './routes'

/** Stylised mouth: lips, tongue, two dental arches and salivary glands. */
export function buildMouth(): ProceduralPart[] {
  const parts: ProceduralPart[] = []

  // tongue: squashed, slightly domed ellipsoid
  const tongue = new THREE.SphereGeometry(1, 32, 20)
  const p = tongue.attributes.position
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const front = (z + 1) / 2 // 0 back .. 1 tip
    x *= 0.2 * (1 - 0.45 * front * front)
    y *= 0.075 * (y > 0 ? 1 : 0.6)
    z *= 0.34
    y += 0.03 * Math.cos(front * Math.PI) // back of tongue rises toward the throat
    p.setXYZ(i, x + MOUTH.tongue[0], y + MOUTH.tongue[1], z + MOUTH.tongue[2])
  }
  tongue.computeVertexNormals()
  parts.push({ geometry: tongue, color: '#d9737a', roughness: 0.5 })

  // lips: an elliptical ring of tube
  const lipPts: [number, number, number][] = []
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2
    lipPts.push([MOUTH.lips[0] + Math.cos(a) * 0.13, MOUTH.lips[1] + Math.sin(a) * 0.045, MOUTH.lips[2] - 0.02 * Math.abs(Math.cos(a))])
  }
  parts.push({ geometry: tubeGeometry(Path3.fromPoints(lipPts, 0.028), 12, 1, false), color: '#c76f70', roughness: 0.45 })

  // teeth: U-shaped arches of rounded blocks
  for (const [y, dir, name] of [[3.235, 1, 'upperTeeth'], [3.165, -1, 'lowerTeeth']] as const) {
    const teeth: THREE.BufferGeometry[] = []
    const count = 14
    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1 // -1..1 across the arch
      const x = t * 0.24
      const z = 0.76 - 0.42 * t * t
      const molar = Math.abs(t) > 0.45
      const g = new THREE.CapsuleGeometry(molar ? 0.022 : 0.016, molar ? 0.02 : 0.035, 3, 8)
      g.translate(x, y + dir * 0.018, z)
      teeth.push(g.toNonIndexed())
    }
    parts.push({ geometry: mergeSimple(teeth), color: '#f4efe4', roughness: 0.3, name })
  }

  // salivary glands: parotid (cheek, in front of the ear) and submandibular (under the jaw)
  const glands: THREE.BufferGeometry[] = []
  for (const s of [-1, 1]) {
    const par = new THREE.SphereGeometry(1, 16, 12)
    par.scale(0.055, 0.1, 0.065)
    par.translate(s * 0.47, 3.33, 0.08)
    glands.push(par)
    const sub = new THREE.SphereGeometry(1, 16, 12)
    sub.scale(0.05, 0.038, 0.065)
    sub.translate(s * 0.27, 3.0, 0.36)
    glands.push(sub)
  }
  parts.push({ geometry: mergeSimple(glands), color: '#d8a98c', roughness: 0.6, name: 'glands' })
  return parts
}

/** Hinge of the epiglottis (front edge of the larynx inlet). */
export const EPIGLOTTIS_HINGE: [number, number, number] = [0, 3.0, 0.115]

/** Pharynx tube plus the epiglottis flap (animated during swallowing). */
export function buildPharynx(): ProceduralPart[] {
  const path = pharynxPath()
  const parts: ProceduralPart[] = [{ geometry: tubeGeometry(path, 18), color: '#d98a82', lumen: true }]
  // leaf-shaped flap hinged at the front of the larynx inlet; at rest it points up behind the tongue
  const epi = new THREE.SphereGeometry(1, 18, 12)
  epi.scale(0.05, 0.06, 0.02)
  epi.translate(0, 0.058, 0)
  epi.rotateX(-0.3)
  epi.translate(EPIGLOTTIS_HINGE[0], EPIGLOTTIS_HINGE[1], EPIGLOTTIS_HINGE[2])
  parts.push({ geometry: epi, color: '#f2a593', roughness: 0.4, name: 'epiglottis' })
  return parts
}

/** Larynx: links the pharynx to the BodyParts3D trachea (part of the airway organ). */
export function buildLarynx(): ProceduralPart[] {
  const path = Path3.spline([[0, 2.99, 0.05], [0, 2.85, 0.07], [0, 2.7, 0.07]], [0.06, 0.07], 0.015)
  return [{ geometry: tubeGeometry(path, 16), color: '#dcc6b2' }]
}
