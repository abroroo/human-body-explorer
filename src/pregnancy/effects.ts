import { useFrame } from '@react-three/fiber'
import { createElement, useEffect, useMemo, type ComponentType } from 'react'
import { fx } from '../core/fx'
import { Path3 } from '../core/paths'
import { useApp } from '../core/store'
import type { Vec3 } from '../core/types'
import { LOW_QUALITY, REDUCED_MOTION } from '../design/tokens'
import { ease, prefersReducedMotion } from '../design/motion'
import { ParticleFlow } from '../particles/ParticleFlow'
import { getSceneWeek } from '../shared/selectors'
import { SUBSTANCE_INFO } from '../shared/substances'
import type { BabyFocusSpec, KickSpec } from '../shared/types'
import type { EffectProps } from '../tours/effects'
import { pregnancyFx } from './fx'
import { pregnancyLayout } from './layout'

/**
 * Workstream B's tour effects, spread into tours/effects/index.ts. Types start with 'anatomy:'.
 * They only write the transient pregnancyFx object (and draw their own particles); the renderer
 * (scene.ts) reads it each frame.
 */

/** Particle budgets follow the craft bar's factors (src/design/tokens.ts, workstream F). */
function budget(): { count: number; speed: number } {
  const reduced = prefersReducedMotion()
  const low = useApp.getState().quality === 'low'
  return {
    count: (reduced ? REDUCED_MOTION.particleCount : 1) * (low ? LOW_QUALITY.particleCount : 1),
    speed: reduced ? REDUCED_MOTION.particleSpeed : 1,
  }
}

/** anatomy:babyFocus: the part being built glows, and the journey's nutrients arrive from the cord. */
function BabyFocus({ spec }: EffectProps<BabyFocusSpec>) {
  useEffect(() => {
    pregnancyFx.focus = spec.part
    pregnancyFx.focusSubstance = spec.substance ?? null
    pregnancyFx.focusTarget = 1
    return () => {
      if (pregnancyFx.focus === spec.part) {
        pregnancyFx.focus = null
        pregnancyFx.focusSubstance = null
        pregnancyFx.focusTarget = 0
      }
    }
  }, [spec.part, spec.substance])

  const flow = useMemo(() => {
    if (!spec.substance) return null
    const L = pregnancyLayout(getSceneWeek())
    const from = L.fetus.umbilicus
    const to = L.fetus.parts[spec.part]
    const mid: Vec3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + L.fetus.length * 0.04, (from[2] + to[2]) / 2]
    const path = Path3.spline([from, mid, to], L.fetus.length * 0.02, L.fetus.length * 0.01)
    const b = budget()
    return {
      segs: [{ path, color: SUBSTANCE_INFO[spec.substance].color }],
      count: Math.max(6, Math.round(28 * b.count)),
      speed: L.fetus.length * 0.35 * b.speed,
      size: L.fetus.length * 0.012,
    }
  }, [spec.part, spec.substance])

  if (!flow) return null
  return createElement(ParticleFlow, { segs: flow.segs, count: flow.count, speed: flow.speed, size: flow.size, emissive: 0.6, fadeIn: true, renderOrder: 3 })
}

/**
 * anatomy:kick: a leg straightens and the uterus wall lifts where the foot lands, `rate` times a
 * second (alternating legs). Follows the tour clock, so it pauses with the tour; gentler with
 * reduced motion.
 */
function Kick({ spec }: EffectProps<KickSpec>) {
  const rate = spec.rate ?? 0.5
  useEffect(
    () => () => {
      pregnancyFx.kick = 0
    },
    [],
  )
  useFrame(() => {
    const t = fx.clock.t * rate
    const p = t - Math.floor(t)
    // a quick push, then a slow settle
    const e = p < 0.1 ? ease.enter(p / 0.1) : p < 0.55 ? 1 - ease.standard((p - 0.1) / 0.45) : 0
    pregnancyFx.kick = e * (prefersReducedMotion() ? 0.5 : 1)
    pregnancyFx.kickSide = Math.floor(t) % 2 === 0 ? 1 : -1
  })
  return null
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ANATOMY_EFFECTS: Record<string, ComponentType<EffectProps<any>>> = {
  'anatomy:babyFocus': BabyFocus,
  'anatomy:kick': Kick,
}
