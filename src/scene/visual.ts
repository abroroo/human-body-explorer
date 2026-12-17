import { scenePreset } from '../app/presets'
import type { useApp } from '../core/store'
import type { SystemId } from '../core/types'
import { getSceneMode, getSceneWeek } from '../shared/selectors'
import { PREGNANCY_ONLY_PART_IDS, type Flow, type SceneMode, type ScenePreset } from '../shared/types'
import type { TourStep } from '../tours/types'
import type { OrganDef } from '../systems/types'

type AppSnapshot = ReturnType<typeof useApp.getState>

export interface OrganVisual {
  visible: boolean
  opacity: number
  highlight: number
  pickable: boolean
}

/** The visibility fields shared by tour steps and scene presets. */
type VisibilitySpec = Pick<TourStep, 'micro' | 'systems' | 'show' | 'hide' | 'focus' | 'xray' | 'ghost'>

const HIDDEN: Readonly<OrganVisual> = { visible: false, opacity: 0, highlight: 0, pickable: false }
const NEUTRAL: ScenePreset = { id: 'neutral' }

/**
 * A's scenePreset with the scene mode as a third argument. A function that declares only (flow,
 * week) still fits this type, so A can start reading `mode` whenever it is ready.
 */
const presetFor: (flow: Flow, week: number, mode: SceneMode) => ScenePreset | null = scenePreset

const isPregnancy = (id: string) => (PREGNANCY_ONLY_PART_IDS as readonly string[]).includes(id)

/** Label or target ids without the pregnancy itself (body mode); the diaphragm, spine and pelvis stay. */
export const withoutParts = (ids: string[] | undefined) => ids?.filter((id) => !isPregnancy(id))

const stripped = new WeakMap<ScenePreset, ScenePreset>()

/**
 * The same preset without the pregnancy (PREGNANCY_ONLY_PART_IDS) in show, focus, labels or xray
 * (body mode). Memoized
 * per preset object, so a memoized preset stays one object per frame.
 */
export function withoutPregnancyParts(p: ScenePreset): ScenePreset {
  let out = stripped.get(p)
  if (!out) {
    const xray = p.xray && Object.fromEntries(Object.entries(p.xray).filter(([id]) => !isPregnancy(id)))
    out = { ...p, show: withoutParts(p.show), focus: withoutParts(p.focus), labels: withoutParts(p.labels), xray }
    stripped.set(p, out)
  }
  return out
}

/**
 * The scene preset in force, derived (never stored): none while a tour plays (its step rules) or in
 * the legacy explorer (its own rules); otherwise A's preset for the flow at the scene week. While
 * week content is paused (scene mode 'body') the pregnancy does not survive in it, whatever A returns.
 */
export function activePreset(s: AppSnapshot): ScenePreset | null {
  if (s.tour.id || s.flow.kind === 'explore') return null
  const mode = getSceneMode()
  const p = presetFor(s.flow, getSceneWeek(), mode) ?? NEUTRAL
  return mode === 'body' ? withoutPregnancyParts(p) : p
}

/** `system` null = not filtered by step.systems (pregnancy parts). */
function specVisual(id: string, system: SystemId | null, base: number, step: VisibilitySpec): OrganVisual {
  if (step.micro) return { ...HIDDEN }
  const inSystems = !step.systems || system === null || step.systems.includes(system)
  const shown = (inSystems || !!step.show?.includes(id)) && !step.hide?.includes(id)
  const focused = !!step.focus?.includes(id)
  let opacity = base
  if (step.xray && id in step.xray) opacity = step.xray[id]
  else if (!focused && step.ghost !== undefined) opacity = step.ghost
  return {
    visible: shown && opacity > 0.01,
    opacity,
    highlight: focused && !(step.xray && id in step.xray) ? 0.45 : 0,
    pickable: shown && opacity > 0.3,
  }
}

/**
 * Single source of truth for how an organ should look right now: the tour step if one plays,
 * else the scene preset of the flow (Inside Nine), else the legacy explore rules.
 */
export function organVisual(o: OrganDef, s: AppSnapshot, step: TourStep | null): OrganVisual {
  if (step) return specVisual(o.id, o.system, o.opacity ?? 1, step)
  const preset = activePreset(s)
  if (preset) {
    const v = specVisual(o.id, o.system, o.opacity ?? 1, preset)
    v.pickable = v.pickable && !!preset.pickable
    return v
  }
  const visible = s.systems[o.system] && (!s.isolated || s.isolated === o.id)
  const highlight = s.selected === o.id ? (s.isolated ? 0.25 : 0.7) : s.hovered === o.id ? 0.35 : 0
  // while an organ is selected, ghost everything else so it can be seen wherever it is
  const ghosted = !!s.selected && !s.isolated && s.selected !== o.id
  const opacity = ghosted ? (s.hovered === o.id ? 0.45 : 0.16) : o.opacity ?? 1
  return { visible, opacity, highlight, pickable: visible && !o.inert }
}

/**
 * Inside Nine: how a pregnancy part (uterus, placenta, cord, fetus, ...; workstream B) should look.
 * Same rules as organs, except that `systems` is ignored; hidden in the legacy explorer, and the
 * pregnancy itself (PREGNANCY_ONLY_PART_IDS) is hidden while week content is paused.
 * Never pickable: taps on the baby go to the shell's hotspots.
 */
export function partVisual(id: string, base: number, s: AppSnapshot, step: TourStep | null): OrganVisual {
  // the legacy explorer is not pregnant; while week content is paused the pregnancy itself is hidden
  // and the mother's own diaphragm, spine and pelvis stay
  if (s.flow.kind === 'explore' || (getSceneMode() === 'body' && isPregnancy(id))) return { ...HIDDEN }
  const spec = step ?? activePreset(s)
  const v = spec ? specVisual(id, null, base, spec) : { visible: true, opacity: base, highlight: 0, pickable: false }
  v.pickable = false
  return v
}
