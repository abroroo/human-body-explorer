import type { L10n, SystemId, Vec3 } from '../core/types'

export interface OrganDef {
  id: string
  system: SystemId
  /** node names inside public/models/anatomy.gltf.json; omit for procedural organs */
  meshes?: string[]
  color: string
  /** per-GLB-mesh colour override (e.g. bone inside a soft-tissue organ) */
  meshColors?: Record<string, string>
  roughness?: number
  /** default opacity in explore mode (1 = opaque) */
  opacity?: number
  name: L10n
  func: L10n
  size: L10n
  time?: L10n
  /** centerline used to parameterise peristalsis waves along the organ */
  lumen?: string
  /** override the automatic label anchor */
  anchor?: Vec3
  /** preferred camera direction when flying to the organ */
  view?: Vec3
  /** minor structure: labelled only when zoomed in, selected or isolated */
  minor?: boolean
  /** don't show a label for this organ */
  noLabel?: boolean
  /** not selectable (context-only geometry) */
  inert?: boolean
}

export interface SystemDef {
  id: SystemId
  name: L10n
  color: string
  blurb: L10n
}
