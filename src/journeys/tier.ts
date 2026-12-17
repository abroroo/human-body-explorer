import type { QualityTier } from '../shared/types'

/** Live particles allowed in any journey step, every effect together (BUILD_PLAN 7.C). */
export const PARTICLE_BUDGET = 1000

/** Particles drawn inside the reused micro scenes themselves (micro/Villus.tsx: its red blood cells). */
export const MICRO_SCENE_PARTICLES: Record<string, number> = { villus: 150, villi: 0, wall: 0, lobule: 0 }

/** The two render inputs a journey adapts to. Read at render time, never stored. */
export interface RenderTier {
  quality: QualityTier
  reducedMotion: boolean
}

/**
 * Count and speed a particle effect runs with. Low quality halves the count (craft bar: "particle
 * counts halved"); reduced motion makes particles fewer and slower while keeping the story.
 */
export function particleTier(count: number, speed: number, tier: RenderTier): { count: number; speed: number } {
  let c = count
  let s = speed
  if (tier.quality === 'low') c *= 0.5
  if (tier.reducedMotion) {
    c *= 0.6
    s *= 0.55
  }
  return { count: Math.max(1, Math.round(c)), speed: s }
}
