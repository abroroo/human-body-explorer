import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { organAnchor, organMeshes } from '../core/anatomy'
import { cam } from '../core/camera'
import { labelLayout, useLabelIds, type LabelPos } from '../core/labels'
import { useApp } from '../core/store'
import { ORGAN_BY_ID, ORGANS } from '../systems/registry'
import { activeStep } from '../tours'
import { microAnchors } from '../micro/common'
import { getSceneMode } from '../shared/selectors'
import { activePreset, withoutParts } from './visual'

const v = new THREE.Vector3()
const tmpT = new THREE.Vector3()

/**
 * Non-overlapping labels: project each organ's anchor, split left/right of the anchors' median,
 * then stack each side as a 1-D column (sorted by height, minimum spacing), so boxes can never
 * overlap. The DOM overlay (ui/LabelOverlay) draws boxes + leader lines from this layout.
 */
export function Labels() {
  const { camera, size } = useThree()

  useFrame(() => {
    const s = useApp.getState()
    const step = activeStep()
    const preset = step ? null : activePreset(s)
    let ids: string[]
    if (!s.labels) ids = []
    else if (step) ids = step.micro ? step.labels ?? [] : step.labels ?? step.focus ?? []
    else if (preset) ids = preset.labels ?? []
    else if (s.isolated) ids = [s.isolated]
    else {
      const near = camera.position.distanceTo(cam.controls?.getTarget(tmpT) ?? tmpT) < 6.5
      ids = ORGANS.filter(
        (o) =>
          !o.noLabel &&
          (!o.minor || near || s.selected === o.id) &&
          organMeshes(o.id).some((m) => m.visible && (m.material as THREE.Material).opacity > 0.3),
      ).map((o) => o.id)
    }
    // while week content is paused no pregnancy part is drawn, so none is labelled
    if (getSceneMode() === 'body') ids = withoutParts(ids) ?? []

    const prev = useLabelIds.getState().ids
    if (prev.length !== ids.length || prev.some((p, i) => p !== ids[i])) useLabelIds.getState().set(ids)

    const { margins, height, gap, widths, pos } = labelLayout
    const items: { id: string; ax: number; ay: number }[] = []
    for (const id of ids) {
      const a = microAnchors.get(id) ?? (ORGAN_BY_ID[id] ? organAnchor(id, ORGAN_BY_ID[id].anchor) : null)
      if (!a) continue
      v.copy(a).project(camera)
      if (v.z > 1 || v.z < -1) continue
      const ax = (v.x * 0.5 + 0.5) * size.width
      const ay = (-v.y * 0.5 + 0.5) * size.height
      if (ax < -50 || ax > size.width + 50 || ay < -50 || ay > size.height + 50) continue
      items.push({ id, ax, ay })
    }
    for (const id of pos.keys()) if (!ids.includes(id)) pos.delete(id)
    if (!items.length) {
      for (const p of pos.values()) p.visible = false
      return
    }
    const xs = items.map((i) => i.ax).sort((a, b) => a - b)
    const mid = items.length === 1 ? size.width / 2 : xs[Math.floor(xs.length / 2)]
    const sides: Record<'l' | 'r', typeof items> = { l: [], r: [] }
    for (const it of items) (it.ax < mid || (it.ax === mid && sides.l.length <= sides.r.length) ? sides.l : sides.r).push(it)

    const top = margins.top + height / 2
    const bottom = size.height - margins.bottom - height / 2
    for (const side of ['l', 'r'] as const) {
      const list = sides[side].sort((a, b) => a.ay - b.ay)
      if (!list.length) continue
      // column x: close to the anchors, but inside the free area of the screen
      const ys = list.map((i) => i.ay)
      for (let i = 0; i < ys.length; i++) ys[i] = Math.max(ys[i], i ? ys[i - 1] + height + gap : top)
      for (let i = ys.length - 1; i >= 0; i--) ys[i] = Math.min(ys[i], i < ys.length - 1 ? ys[i + 1] - height - gap : bottom)
      for (let i = 0; i < ys.length; i++) ys[i] = Math.max(ys[i], i ? ys[i - 1] + height + gap : top) // re-pin top if crowded
      const edge = side === 'l' ? Math.min(...list.map((i) => i.ax)) - 46 : Math.max(...list.map((i) => i.ax)) + 46
      list.forEach((it, i) => {
        const w = widths.get(it.id) ?? 120
        let x = side === 'l' ? edge - w : edge
        x = Math.max(margins.left, Math.min(x, size.width - margins.right - w))
        const p: LabelPos = { x, y: ys[i], ax: it.ax, ay: it.ay, side, visible: true }
        pos.set(it.id, p)
      })
    }
    for (const [id, p] of pos) if (!items.find((i) => i.id === id)) p.visible = false
  })

  return null
}
