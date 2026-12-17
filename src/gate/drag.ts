/**
 * The feel of the drag: numbers and the follow spring, kept apart from the overlay so they can be
 * tested. Transient UI only (BUILD_PLAN 4.2).
 */

/** px of movement before a press becomes a drag (a smaller move is a tap) */
export const SLOP = 7
/** px the substance rises above a finger, so the finger never hides it */
export const LIFT_TOUCH = 58
export const LIFT_MOUSE = 6
/** stiffness of the follow spring (1/s^2) and its damping: a little give, then it settles */
export const STIFF = 560
export const DAMPING = 2 * Math.sqrt(STIFF) * 0.74

export interface SpringPoint {
  x: number
  y: number
  vx: number
  vy: number
}

/**
 * Moves `p` toward (tx, ty) by dt seconds: a semi-implicit spring in fixed substeps of at most
 * 1/120 s, so it stays stable when a slow device delivers long frames (one 50 ms step of this
 * stiffness would diverge). Allocation-free.
 */
export function springTo(p: SpringPoint, tx: number, ty: number, dt: number) {
  if (!(dt > 0)) return p
  const n = Math.min(60, Math.ceil(dt * 120))
  const h = dt / n
  for (let i = 0; i < n; i++) {
    p.vx += (STIFF * (tx - p.x) - DAMPING * p.vx) * h
    p.vy += (STIFF * (ty - p.y) - DAMPING * p.vy) * h
    p.x += p.vx * h
    p.y += p.vy * h
  }
  return p
}
