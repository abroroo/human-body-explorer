import type { useApp } from '../core/store'
import type { TourStep } from '../tours/types'
import type { OrganDef } from '../systems/types'

type AppSnapshot = ReturnType<typeof useApp.getState>

export interface OrganVisual {
  visible: boolean
  opacity: number
  highlight: number
  pickable: boolean
}

/** Single source of truth for how an organ should look right now. */
export function organVisual(o: OrganDef, s: AppSnapshot, step: TourStep | null): OrganVisual {
  if (step) {
    if (step.micro) return { visible: false, opacity: 0, highlight: 0, pickable: false }
    const inSystems = !step.systems || step.systems.includes(o.system)
    const shown = (inSystems || !!step.show?.includes(o.id)) && !step.hide?.includes(o.id)
    const focused = !!step.focus?.includes(o.id)
    let opacity = o.opacity ?? 1
    if (step.xray && o.id in step.xray) opacity = step.xray[o.id]
    else if (!focused && step.ghost !== undefined) opacity = step.ghost
    return {
      visible: shown && opacity > 0.01,
      opacity,
      highlight: focused && !(step.xray && o.id in step.xray) ? 0.45 : 0,
      pickable: shown && opacity > 0.3,
    }
  }
  const visible = s.systems[o.system] && (!s.isolated || s.isolated === o.id)
  const highlight = s.selected === o.id ? (s.isolated ? 0.25 : 0.7) : s.hovered === o.id ? 0.35 : 0
  // while an organ is selected, ghost everything else so it can be seen wherever it is
  const ghosted = !!s.selected && !s.isolated && s.selected !== o.id
  const opacity = ghosted ? (s.hovered === o.id ? 0.45 : 0.16) : o.opacity ?? 1
  return { visible, opacity, highlight, pickable: visible && !o.inert }
}
