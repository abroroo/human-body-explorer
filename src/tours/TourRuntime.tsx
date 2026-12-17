import { useFrame } from '@react-three/fiber'
import { useEffect } from 'react'
import { fx, resetFx } from '../core/fx'
import { useApp } from '../core/store'
import { EFFECTS } from './effects'
import { TOUR_BY_ID } from './index'

/**
 * Lives inside the Canvas. Owns the step clock (fx.clock), auto-advances steps and mounts the
 * effect components listed in the active step. Effects read fx.clock in their own useFrame.
 */
export function TourRuntime() {
  const id = useApp((s) => s.tour.id)
  const stepIndex = useApp((s) => s.tour.step)
  const epoch = useApp((s) => s.tour.epoch)
  const tour = id ? TOUR_BY_ID[id] : null
  const step = tour?.steps[stepIndex]

  useEffect(() => {
    resetFx()
    fx.clock.t = 0
    fx.clock.duration = step?.duration ?? 1
  }, [id, stepIndex, epoch, step])

  useFrame((_, dt) => {
    const s = useApp.getState()
    fx.clock.playing = s.tour.playing
    fx.clock.speed = s.tour.speed
    if (!tour || !step || !s.tour.playing) return
    fx.clock.t += Math.min(dt, 0.1) * s.tour.speed
    if (fx.clock.t >= step.duration) {
      if (s.tour.step < tour.steps.length - 1) {
        s.setStep(s.tour.step + 1)
      } else {
        fx.clock.t = step.duration
        s.setPlaying(false)
      }
    }
  })

  if (!tour || !step) return null
  return (
    <group key={`${id}-${stepIndex}-${epoch}`}>
      {step.effects.map((spec, i) => {
        const Comp = EFFECTS[spec.type]
        if (!Comp) {
          console.warn('Unknown effect', spec.type)
          return null
        }
        return <Comp key={i} spec={spec} />
      })}
    </group>
  )
}
