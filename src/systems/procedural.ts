import type * as THREE from 'three'
import { buildGutArteryExtension, buildHepaticVeins, buildMesentericVeins, buildPortalVein } from './circulatory/vessels'
import { buildLarynx, buildMouth, buildPharynx } from './digestive/mouth'

export interface ProceduralPart {
  geometry: THREE.BufferGeometry
  color: string
  roughness?: number
  /** geometry carries an aU attribute (peristalsis waves) */
  lumen?: boolean
  name?: string
}

/** organ id -> extra procedural geometry (added to any GLB meshes the organ already has) */
export const PROCEDURAL: Record<string, () => ProceduralPart[]> = {
  mouth: buildMouth,
  pharynx: buildPharynx,
  trachea: buildLarynx,
  portalVein: buildPortalVein,
  mesentericVeins: buildMesentericVeins,
  hepaticVeins: buildHepaticVeins,
  gutArteries: buildGutArteryExtension,
}
