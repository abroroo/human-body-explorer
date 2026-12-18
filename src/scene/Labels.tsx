import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { organAnchor, organMeshes } from '../core/anatomy'
import { cam } from '../core/camera'
import { labelLayout, useLabelIds, type LabelPos } from '../core/labels'
import { tr } from '../core/types'
import { MICRO_LABELS } from '../micro/labels'
import { keepOut, labelBudget, planLabels, type Candidate } from '../app/labelPlan'
import { useApp } from '../core/store'
import { ORGAN_BY_ID, ORGANS } from '../systems/registry'
import { activeStep } from '../tours'
import { microAnchors } from '../micro/common'
import { getSceneMode } from '../shared/selectors'
import { activePreset, withoutParts } from './visual'

const v = new THREE.Vector3()
const tmpT = new THREE.Vector3()
const shown = new Set<string>()

/** a label's width before the overlay has measured it: its name's length, roughly */
const guessWidth = (id: string) => {
  const name = (ORGAN_BY_ID[id] ?? MICRO_LABELS[id])?.name
  const text = name ? tr(name, useApp.getState().lang) : id
  return 30 + text.length * 6.6
}

/**
 * Labels a person can read: every frame, the candidates (what the step, the look or the explorer
 * names) are projected, and the label plan (app/labelPlan.ts) keeps only those whose anchor is in
 * the free area of the screen, within a budget for the screen's size, most important first (the
 * tapped or focused organ always), each beside its own anchor with a short leader and no overlap.
 * The DOM overlay (ui/LabelOverlay) draws boxes and leader lines from this layout. The user's
 * labels switch is the only thing that turns them all off.
 */
export function Labels() {
  const { camera, size } = useThree()

  useFrame(() => {
    const s = useApp.getState()
    const step = activeStep()
    const preset = step ? null : activePreset(s)
    let ids: string[]
    // labels off: only the organ the user tapped is named, until they tap elsewhere
    if (!s.labels) ids = s.selected ? [s.selected] : []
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
    // labels on: the tapped organ is always among them
    if (s.labels && s.selected && !ids.includes(s.selected)) ids = [...ids, s.selected]
    // while week content is paused no pregnancy part is drawn, so none is labelled
    if (getSceneMode() === 'body') ids = withoutParts(ids) ?? []

    const pinned = new Set<string>([...(step?.focus ?? preset?.focus ?? []), ...(s.selected ? [s.selected] : []), ...(s.isolated ? [s.isolated] : [])])
    const candidates: Candidate[] = []
    for (const id of ids) {
      const a = microAnchors.get(id) ?? (ORGAN_BY_ID[id] ? organAnchor(id, ORGAN_BY_ID[id].anchor) : null)
      if (!a) continue
      v.copy(a).project(camera)
      if (v.z > 1 || v.z < -1) continue
      candidates.push({
        id,
        ax: (v.x * 0.5 + 0.5) * size.width,
        ay: (-v.y * 0.5 + 0.5) * size.height,
        depth: camera.position.distanceTo(a),
        pinned: pinned.has(id),
      })
    }

    const { margins, height, gap, widths, pos } = labelLayout
    const free = { left: margins.left, top: margins.top, right: size.width - margins.right, bottom: size.height - margins.bottom }
    const placed = planLabels({
      candidates,
      free,
      keepOut,
      width: (id) => widths.get(id) ?? guessWidth(id),
      height,
      gap,
      budget: labelBudget(size.width, free.bottom - free.top),
      shown,
    })

    shown.clear()
    for (const p of placed) {
      shown.add(p.id)
      const lp: LabelPos = pos.get(p.id) ?? { x: 0, y: 0, ax: 0, ay: 0, side: p.side, visible: true }
      lp.x = p.x
      lp.y = p.y
      lp.ax = p.ax
      lp.ay = p.ay
      lp.side = p.side
      lp.visible = true
      pos.set(p.id, lp)
    }
    for (const [id, lp] of pos) if (!shown.has(id)) lp.visible = false

    // the overlay mounts a box for each label shown; the set changes calmly (hysteresis)
    const prev = useLabelIds.getState().ids
    const next = placed.map((p) => p.id).sort()
    if (prev.length !== next.length || prev.some((p, i) => p !== next[i])) useLabelIds.getState().set(next)
  })

  return null
}
