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
 * - `free`: the part of the screen the gate's header and panel leave free (client px), measured by
 *   the overlay, so the scene can keep the villus inside it on any viewport.
 */
export interface GateView {
  target: { ok: boolean; cx: number; cy: number; rx: number; ry: number }
  pointer: { active: boolean; x: number; y: number; over: boolean }
  drop: { x: number; y: number }
  nudge: number
  clock: number
  free: { ok: boolean; top: number; bottom: number; left: number; right: number }
}

export const gateView: GateView = {
  target: { ok: false, cx: 0, cy: 0, rx: 0, ry: 0 },
  pointer: { active: false, x: 0, y: 0, over: false },
  drop: { x: 0, y: 0 },
  nudge: -1,
  clock: 0,
  free: { ok: false, top: 0, bottom: 0, left: 0, right: 0 },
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
  // `free` is the overlay's measurement: only the overlay clears it, when it unmounts
}

/**
 * Pure: how to place the close-up so its region of interest (`box`, as projected on screen with the
 * authored placement) sits inside `free` with `margin` px to spare. Keeps the authored placement
 * (scale 1, no shift) whenever it already fits and could not grow by a clear margin, so ordinary
 * phones never see the villus move; else shrinks it as needed (never below `minScale`) or grows it
 * (at most `maxScale`) and moves its centre to the free area's centre.
 * Returns the scale and the screen point (client px) the box centre should land on.
 */
export function fitBox(
  box: { left: number; right: number; top: number; bottom: number },
  free: { top: number; bottom: number; left: number; right: number },
  margin = 10,
  minScale = 0.45,
  maxScale = 1.3,
): { scale: number; cx: number; cy: number; moved: boolean } {
  const f = { left: free.left + margin, right: free.right - margin, top: free.top + margin, bottom: free.bottom - margin }
  const bw = box.right - box.left, bh = box.bottom - box.top
  const fw = f.right - f.left, fh = f.bottom - f.top
  const cx = (box.left + box.right) / 2, cy = (box.top + box.bottom) / 2
  const stay = { scale: 1, cx, cy, moved: false }
  if (bw <= 0 || bh <= 0 || fw <= 0 || fh <= 0) return stay
  const fits = box.left >= f.left && box.right <= f.right && box.top >= f.top && box.bottom <= f.bottom
  const room = Math.min(fw / bw, (fh * 0.92) / bh)
  if (fits && room < 1.12) return stay
  const scale = Math.max(minScale, Math.min(maxScale, room))
  return { scale, cx: (f.left + f.right) / 2, cy: (f.top + f.bottom) / 2, moved: true }
}

