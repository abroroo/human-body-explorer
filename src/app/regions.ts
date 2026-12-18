/**
 * "Your body": where each region sits in the scene and how the camera looks at it (workstream A's
 * data). Which structures a region highlights comes from the content itself (the targets of its
 * questions' beats), so a new question needs no change here; a new region needs one entry, which
 * the Record type demands.
 */
import { questionsForRegion } from '../content'
import type { Vec3 } from '../core/types'
import { fitSphereDistance } from '../core/camera'
import { pregnancyLayout } from '../pregnancy/layout'
import { BODY_REGIONS, type BodyQuestion, type BodyRegion, type SceneTargetId } from '../shared/types'
import type { CameraSpec } from '../tours/types'

/** Structures that are the baby: questions that show them are hidden while week content is paused. */
export const BABY_TARGETS: readonly SceneTargetId[] = ['fetus', 'cord', 'placenta']

export interface RegionView {
  /** the structure the region's hotspot sits on (an organ, or a pregnancy part B registers) */
  anchor: SceneTargetId
  /** where the hotspot goes until that structure has an anchor (B's parts before they load) */
  fallback: (week: number) => Vec3
  /** how the camera looks at the region once it is chosen */
  camera: (week: number) => CameraSpec
}

const uterus = (week: number) => pregnancyLayout(week).uterus

export const REGION_VIEW: Record<BodyRegion, RegionView> = {
  chest: {
    anchor: 'heart',
    fallback: () => [0.15, 1.05, 0.35],
    camera: () => ({ target: [0.2, 0.55, 0.2], dir: [0.45, 0.12, 1], distance: 8.5 }),
  },
  belly: {
    anchor: 'uterus',
    fallback: (w) => {
      const u = uterus(w)
      return [u.center[0], u.center[1], u.center[2] + u.radii[2] * 0.9]
    },
    // the whole uterus above the body card, at every week
    camera: (w) => ({ target: uterus(w).center, dir: [0.75, 0.08, 1], distance: fitSphereDistance(Math.max(...uterus(w).radii) * 1.1, 0.42) }),
  },
  back: {
    anchor: 'spine',
    fallback: () => [0, -1.4, -0.75],
    camera: () => ({ target: [0, -1.1, -0.5], dir: [1, 0.12, -0.45], distance: 8.5 }),
  },
  bladder: {
    anchor: 'bladder',
    fallback: () => [0, -3.3, -0.05],
    camera: () => ({ target: [0, -2.9, 0], dir: [0.55, 0.1, 1], distance: 7 }),
  },
}

/** Whether a question is about the baby (its scene shows the baby). */
export const isAboutBaby = (q: BodyQuestion) => q.beats.some((b) => b.targets.some((t) => BABY_TARGETS.includes(t)))

/**
 * The questions of a region, in the content's order; none at all while week content is paused:
 * every question's scene shows the pregnancy causing the symptom.
 */
export function questionsFor(region: BodyRegion, paused: boolean): BodyQuestion[] {
  if (paused) return []
  return questionsForRegion(region).filter((q) => !!q)
}

/** The regions that have at least one question to show. */
export const regionsWithQuestions = (paused: boolean): BodyRegion[] => BODY_REGIONS.filter((r) => questionsFor(r, paused).length > 0)

/** What a region highlights: every structure its questions point at, in order, without repeats. */
export function regionTargets(region: BodyRegion): SceneTargetId[] {
  const out: SceneTargetId[] = []
  for (const q of questionsFor(region, false)) for (const b of q.beats) for (const t of b.targets) if (!out.includes(t)) out.push(t)
  return out
}
