/**
 * Transient UI shared between the gate's DOM overlay and its 3D scene (BUILD_PLAN 4.2: "a
 * module-level mutable object read in useFrame"). Not app state: nothing here survives the gate,
 * nothing subscribes to it, and the only stored gate state is useGate (store.ts).
 *
 * - `target`: where the villus is on screen, written by the scene every frame, read by the overlay
 *   to hit-test a drop and to fly the keyboard path to it.
 * - `pointer`: where the dragged substance is, written by the overlay, read by the scene so the
 *   villus can answer it (glow, lean) before the drop.
 * - `drop`: where it was let go, written by the overlay just before useGate.drop(true), read by the
 *   scene when the state turns to crossing, so the particles bloom right there.
 * - `nudge`: time (performance.now) of the last tap without a drag, so the villus can show where to
 *   drag to.
 * - `clock`: seconds of the current crossing on the scene's own clock (QA waits on it: a software
 *   renderer runs the scene slower than real time).
 */
export interface GateView {
  target: { ok: boolean; cx: number; cy: number; rx: number; ry: number }
  pointer: { active: boolean; x: number; y: number; over: boolean }
  drop: { x: number; y: number }
  nudge: number
  clock: number
}

export const gateView: GateView = {
  target: { ok: false, cx: 0, cy: 0, rx: 0, ry: 0 },
  pointer: { active: false, x: 0, y: 0, over: false },
  drop: { x: 0, y: 0 },
  nudge: -1,
  clock: 0,
}

/** Extra room around the villus that still counts as a drop on it (px): generous for fingers. */
export const DROP_SLOP = 36

/** Is a screen point (client px) on the villus? An ellipse round its projection, plus the slop. */
export function overVillus(x: number, y: number, t = gateView.target): boolean {
  if (!t.ok) return false
  const dx = (x - t.cx) / (t.rx + DROP_SLOP)
  const dy = (y - t.cy) / (t.ry + DROP_SLOP)
  return dx * dx + dy * dy <= 1
}

export function resetGateView() {
  gateView.target.ok = false
  gateView.pointer.active = false
  gateView.pointer.over = false
  gateView.nudge = -1
}
