import { fitSphereDistance } from '../core/camera'
import { fetusBounds } from '../pregnancy/layout'
import { BODY_REGIONS, type BodyRegion, type Flow, type SceneMode, type ScenePreset } from '../shared/types'
import type { Vec3 } from '../core/types'
import type { CameraSpec } from '../tours/types'
import { ORGANS } from '../systems/registry'
import { REGION_VIEW, regionTargets } from './regions'

/**
 * The static look of the scene for a flow state at a scene week (workstream A): framing, what is
 * ghosted or focused, the hull, labels. Derived, never stored. Pure, and the same object for the
 * same (flow, week, mode): the scene calls it for every organ on every frame (scene/visual.ts).
 *
 * `mode` is the shared scene mode: 'body' while week content is paused. Then every flow state shows
 * the whole body at rest, never a pregnancy framing (the shared layer also strips the pregnancy parts).
 *
 * Camera distances are fitted for the 390 x 844 portrait reference; CameraRig only moves farther on
 * narrower or shorter screens. The baby and the belly carry the week (their position follows the growing uterus);
 * every other look is the same at every week, so scrubbing never moves the camera.
 *
 * null = the neutral look (only in the body explorer, whose organs follow the explorer's own rules:
 * systems shown, the organ singled out; its camera is BODY_VIEW).
 */

/** The body explorer's view: head to pelvis, where the organs are, a little from the body's left. */
export const BODY_VIEW: CameraSpec = { target: [0, 1.5, 0.05], dir: [0.3, 0.06, 1], distance: 17 }

/** The whole torso, three-quarter from the body's left so the belly reads in profile. */
const TORSO: CameraSpec = { target: [0, -0.7, 0.15], dir: [0.62, 0.1, 1], distance: 13.5 }

interface Recipe {
  key: string
  /** whether the look depends on the week (cached per week) */
  byWeek: boolean
  build: (week: number) => ScenePreset
}

const fixed = (preset: ScenePreset): Recipe => ({ key: preset.id, byWeek: false, build: () => preset })

/** "Drag to now": a side view where the belly, uterus and baby visibly grow under the finger. */
const WEEK = fixed({
  id: 'week',
  ghost: 0.16,
  focus: ['uterus', 'placenta', 'cord', 'fetus'],
  camera: { target: [0, -1.25, 0.35], dir: [1, 0.08, 0.55], distance: 13 },
})

/** Home: one living scene; the baby is the brightest thing in it. */
const HOME = fixed({ id: 'home', ghost: 0.2, focus: ['fetus'], camera: TORSO })

/** Following a meal: the gut in front, everything else faint. */
const HOME_PLATE = fixed({
  id: 'home:plate',
  systems: ['digestive', 'helpers'],
  ghost: 0.42,
  focus: ['stomach', 'fetus'],
  camera: { target: [0.1, -0.9, 0.2], dir: [0.35, 0.1, 1], distance: 13 },
})

/** "Where do you feel it?": the torso from the side and front, so the back, the belly, the chest and
 *  the bladder each have their own place on screen. */
const HOME_BODY = fixed({
  id: 'home:body',
  ghost: 0.2,
  camera: { target: [0, -1.1, 0], dir: [0.95, 0.06, 0.85], distance: 17 },
})

/**
 * The baby close-up, framed from B's `fetusBounds` so the whole curled baby, head and face
 * included, sits above the baby card at every week: the camera looks at the face (turned a little
 * toward the front of the belly), at the distance that fits the bounding sphere into the part of the
 * screen the card leaves free. The pregnancy parts go nearly clear, the organs fade to a ghost.
 */
const FRONT = 0.35
/** share of the 390 x 844 reference screen height left above the baby card and under the header */
const ABOVE_BABY_CARD = 0.4
const HOME_BABY: Recipe = {
  key: 'home:baby',
  byWeek: true,
  build: (week) => {
    const b = fetusBounds(week)
    const n = Math.hypot(b.face[0], b.face[1], b.face[2])
    const dir: Vec3 = n > 1e-6 ? [b.face[0] / n, b.face[1] / n, b.face[2] / n + FRONT] : [0.55, 0.06, 1]
    return {
      id: 'home:baby',
      ghost: 0.05,
      xray: { uterus: 0.12, placenta: 0.35, uterineArteries: 0.15 },
      focus: ['fetus'],
      body: 0.3,
      camera: { target: b.center, dir, distance: fitSphereDistance(b.radius, ABOVE_BABY_CARD) },
    }
  },
}

const regionRecipe = (region: BodyRegion): Recipe => ({
  key: `home:body:${region}`,
  byWeek: true,
  build: (week) => {
    const targets = regionTargets(region)
    return {
      id: `home:body:${region}`,
      ghost: 0.14,
      focus: targets,
      labels: targets,
      body: 0.6,
      camera: REGION_VIEW[region].camera(week),
    }
  },
})

const REGION_RECIPES = Object.fromEntries(BODY_REGIONS.map((r) => [r, regionRecipe(r)])) as Record<BodyRegion, Recipe>

/**
 * Week content paused: the whole body, quietly, from the front and a little to the side. No
 * framing in this mode looks for the baby or the uterus.
 */
const BODY_AT_REST = fixed({
  id: 'body:rest',
  ghost: 0.22,
  camera: { target: [0, -0.2, 0.05], dir: [0.35, 0.08, 1], distance: 16 },
})

function recipeFor(flow: Flow, mode: SceneMode): Recipe | null {
  if (flow.kind === 'explore') return null
  if (mode === 'body') return BODY_AT_REST
  switch (flow.kind) {
    case 'onboarding':
      return WEEK
    case 'settings':
      return HOME
    case 'home':
      switch (flow.card.kind) {
        case 'baby':
          return HOME_BABY
        case 'plate':
          return HOME_PLATE
        case 'body':
          return flow.card.region ? REGION_RECIPES[flow.card.region] : HOME_BODY
        // red flags never get a scene: the body stays as it was, behind the sheet
        case 'safety':
        case 'none':
          return HOME
      }
  }
}

// --- labels ---------------------------------------------------------------------------------------

/** the pregnancy parts that carry a name on the body (the rest are context: spine, pelvis, ...) */
const PART_LABELS = ['uterus', 'placenta', 'fetus']
const MAJOR_ORGANS = ORGANS.filter((o) => !o.minor && !o.noLabel)

/**
 * Every look names what it shows, as the original explorer did: its own targets first, then the
 * major organs of the systems it draws, then the pregnancy parts it does not hide (paused: Labels
 * drops those). Only the user's labels switch hides them.
 */
export function withLabels(p: ScenePreset): ScenePreset {
  const hidden = new Set(p.hide ?? [])
  const organs = MAJOR_ORGANS.filter((o) => (!p.systems || p.systems.includes(o.system) || p.show?.includes(o.id)) && !hidden.has(o.id)).map((o) => o.id)
  const parts = PART_LABELS.filter((id) => !hidden.has(id))
  const labels = [...new Set([...(p.labels ?? []), ...organs, ...parts])]
  return { ...p, labels }
}

const cache = new Map<string, ScenePreset>()
/** the last answer: the scene asks with the same flow object and week many times per frame */
let last: { flow: Flow; week: number; mode: SceneMode; preset: ScenePreset | null } | null = null

export function scenePreset(flow: Flow, week: number, mode: SceneMode = 'pregnancy'): ScenePreset | null {
  if (last && last.flow === flow && last.week === week && last.mode === mode) return last.preset
  const r = recipeFor(flow, mode)
  let preset: ScenePreset | null = null
  if (r) {
    const key = r.byWeek ? `${r.key}@${week}` : r.key
    preset = cache.get(key) ?? null
    if (!preset) {
      if (cache.size > 64) cache.clear()
      preset = withLabels(r.build(week))
      cache.set(key, preset)
    }
  }
  last = { flow, week, mode, preset }
  return preset
}
