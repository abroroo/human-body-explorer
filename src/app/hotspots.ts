/**
 * Tap targets on the living scene (the baby, the body regions). The canvas side projects each
 * target's 3D anchor to the screen every frame and writes it here; the DOM side reads it in its own
 * animation frame and moves its buttons. A module-level transient object, like core/labels.ts: never
 * app state, never rendered through React.
 */
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { organAnchor } from '../core/anatomy'
import { microAnchors } from '../micro/common'
import { pregnancyLayout } from '../pregnancy/layout'
import { getScene } from '../shared/selectors'
import { BODY_REGIONS, MATERNAL_ORGAN_IDS, PREGNANCY_ONLY_PART_IDS, type BodyRegion, type MaternalOrganId } from '../shared/types'
import { DEFAULT_WEEK } from '../shared/week'
import { REGION_VIEW } from './regions'

export type HotspotId = 'baby' | BodyRegion
export const HOTSPOT_IDS: readonly HotspotId[] = ['baby', ...BODY_REGIONS]

export interface HotspotPos {
  x: number
  y: number
  visible: boolean
}

export const hotspotLayout = new Map<HotspotId, HotspotPos>(HOTSPOT_IDS.map((id) => [id, { x: 0, y: 0, visible: false }]))

const isOrgan = (id: string): id is MaternalOrganId => (MATERNAL_ORGAN_IDS as readonly string[]).includes(id)
const tmp = new THREE.Vector3()

/** Where a target sits now: B's registered anchor, an organ's surface, or the table's fallback. */
function anchorOf(id: HotspotId, week: number, out: THREE.Vector3): THREE.Vector3 {
  if (id === 'baby') {
    const a = microAnchors.get('fetus')
    return a ? out.copy(a) : out.fromArray(pregnancyLayout(week).fetus.center)
  }
  const view = REGION_VIEW[id]
  const a = microAnchors.get(view.anchor) ?? (isOrgan(view.anchor) ? organAnchor(view.anchor) : null)
  return a ? out.copy(a) : out.fromArray(view.fallback(week))
}

/** Lives inside the Canvas (scene/Scene.tsx). */
export function HotspotProjector() {
  const { camera, size } = useThree()
  useFrame(() => {
    const scene = getScene()
    // paused week content: the body without the pregnancy, so there is no baby to tap
    const week = scene.mode === 'pregnancy' ? scene.week : null
    for (const id of HOTSPOT_IDS) {
      const p = hotspotLayout.get(id)!
      if (week === null && (id === 'baby' || (PREGNANCY_ONLY_PART_IDS as readonly string[]).includes(REGION_VIEW[id as BodyRegion].anchor))) {
        p.visible = false
        continue
      }
      anchorOf(id, week ?? DEFAULT_WEEK, tmp).project(camera)
      p.x = (tmp.x * 0.5 + 0.5) * size.width
      p.y = (-tmp.y * 0.5 + 0.5) * size.height
      p.visible = tmp.z > -1 && tmp.z < 1 && p.x > 0 && p.x < size.width && p.y > 0 && p.y < size.height
    }
  })
  return null
}
