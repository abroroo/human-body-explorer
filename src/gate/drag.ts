import { damp } from '../design/motion'
import { DAMPING } from '../design/tokens'

/**
 * The feel of the drag: numbers and the follow step, kept apart from the overlay so they can be
 * tested. Transient UI only (BUILD_PLAN 4.2). Per the craft kit (src/design/CRAFT_REVIEW.md) the
 * substance follows the finger with damp(DAMPING.follow) and settles with DAMPING.settle: calm,
 * frame-rate independent, never overshooting. The "give" is in the stretch along its velocity and
 * the swell over the villus, both drawn by the overlay from `vx`, `vy`.
 */

/** px of movement before a press becomes a drag (a smaller move is a tap) */
export const SLOP = 7
/** px the substance rises above a finger, so the finger never hides it */
export const LIFT_TOUCH = 58
export const LIFT_MOUSE = 6
/** how far over the villus the held substance is drawn toward its middle (0..1) */
export const MAGNET = 0.12
/** most it stretches along its motion, and the speed (px/s) at which it does */
export const STRETCH_MAX = 0.16
export const STRETCH_SPEED = 4200

export interface FollowPoint {
  x: number
  y: number
  /** velocity of the last step (px/s), for the stretch */
  vx: number
  vy: number
}

/** Moves `p` toward (tx, ty) by dt seconds at `rate` (1/s). Exact for any dt; allocation-free. */
export function followTo(p: FollowPoint, tx: number, ty: number, dt: number, rate: number = DAMPING.follow) {
  if (!(dt > 0)) return p
  const x = damp(p.x, tx, rate, dt)
  const y = damp(p.y, ty, rate, dt)
  p.vx = (x - p.x) / dt
  p.vy = (y - p.y) / dt
  p.x = x
  p.y = y
  return p
}

/** How much the substance stretches along its motion at this velocity (0..STRETCH_MAX). */
export const stretchFor = (vx: number, vy: number) => Math.min(STRETCH_MAX, Math.hypot(vx, vy) / STRETCH_SPEED)
