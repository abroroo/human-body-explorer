/**
 * Which labels the body shows, and where (scene/Labels.tsx runs this every frame). A person must
 * be able to read the body, so labels follow a budget:
 *
 * - Only an anchor inside the free area of the scene (not under the header, a panel or a card, not
 *   off-screen, not under a keep-out such as "Follow the guide") can carry a label.
 * - At most `labelBudget()` labels at once: about 7 on a phone, more on a wider screen.
 * - The ones that matter in this view win: the tapped or focused organs always, then the anchors
 *   nearest the middle of the free area and nearest the camera. A label already shown keeps a
 *   bonus, so the set changes calmly while the body turns (hysteresis).
 * - Each label sits beside its own anchor, on the side away from the middle, with a short leader;
 *   labels never overlap each other or a keep-out. A label that cannot be placed is not shown.
 *
 * Pure apart from `keepOut`, which the DOM overlay (ui/LabelOverlay) refreshes every frame.
 */

export interface Rect {
  left: number
  top: number
  right: number
  bottom: number
}

export interface Candidate {
  id: string
  /** anchor on screen (px) */
  ax: number
  ay: number
  /** distance from the camera (world units) */
  depth: number
  /** the tapped or focused organ: always labelled while its anchor is in the free area */
  pinned?: boolean
}

export interface Placed {
  id: string
  /** label box: left edge x, centre y (px) */
  x: number
  y: number
  ax: number
  ay: number
  side: 'l' | 'r'
}

export interface PlanInput {
  candidates: Candidate[]
  /** the part of the screen no panel covers */
  free: Rect
  /** small controls over the scene that labels keep clear of (e.g. "Follow the guide") */
  keepOut: Rect[]
  /** label widths (px), as measured by the overlay; a default until then */
  width: (id: string) => number
  height: number
  gap: number
  budget: number
  /** the labels shown in the last frame (hysteresis) */
  shown: ReadonlySet<string>
}

/** horizontal distance from an anchor to its label's near edge (px): the leader's length */
export const LEADER = 14
/** an anchor this close to the free area's edge (px) is treated as outside it */
const INSET = 6
/** score bonus of a label already shown, as a share of the free area's diagonal */
const STICKY = 0.12

/** Small controls drawn over the scene, refreshed by the DOM overlay every frame. */
export const keepOut: Rect[] = []

/** How many labels the screen can carry: about 7 on a phone, up to 14 on a wide one. */
export function labelBudget(width: number, freeHeight: number): number {
  const byWidth = width < 600 ? 7 : width < 1000 ? 10 : 14
  const byHeight = Math.floor(freeHeight / 52)
  return Math.max(3, Math.min(byWidth, byHeight))
}

export const inside = (r: Rect, x: number, y: number, inset = 0) =>
  x >= r.left + inset && x <= r.right - inset && y >= r.top + inset && y <= r.bottom - inset

const overlaps = (a: Rect, b: Rect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

/** Pure: the labels to show and where, most important first. */
export function planLabels(p: PlanInput): Placed[] {
  const { free, height: h, gap } = p
  const cx = (free.left + free.right) / 2
  const cy = (free.top + free.bottom) / 2
  const diag = Math.max(1, Math.hypot(free.right - free.left, free.bottom - free.top))

  const visible = p.candidates.filter((c) => inside(free, c.ax, c.ay, INSET) && !p.keepOut.some((k) => inside(k, c.ax, c.ay)))
  if (!visible.length) return []
  let near = Infinity
  let far = -Infinity
  for (const c of visible) {
    near = Math.min(near, c.depth)
    far = Math.max(far, c.depth)
  }
  const score = (c: Candidate) =>
    (c.pinned ? -10 : 0) +
    Math.hypot(c.ax - cx, c.ay - cy) / diag +
    (0.25 * (c.depth - near)) / Math.max(1e-6, far - near) -
    (p.shown.has(c.id) ? STICKY : 0)
  const ranked = visible.map((c) => ({ c, s: score(c) })).sort((a, b) => a.s - b.s || (a.c.id < b.c.id ? -1 : 1))

  const placed: Placed[] = []
  const boxes: Rect[] = []
  const free_ = (r: Rect) => r.left >= free.left && r.right <= free.right && r.top >= free.top && r.bottom <= free.bottom
  const clear = (r: Rect) => free_(r) && !boxes.some((b) => overlaps(b, r)) && !p.keepOut.some((k) => overlaps(k, r))

  for (const { c } of ranked) {
    if (placed.length >= p.budget && !c.pinned) break
    const w = p.width(c.id)
    const away: 'l' | 'r' = c.ax < cx ? 'l' : 'r'
    const sides: ('l' | 'r')[] = away === 'l' ? ['l', 'r'] : ['r', 'l']
    let spot: Placed | null = null
    // beside the anchor, then a row up or down, then the other side
    search: for (const side of sides) {
      const x = side === 'l' ? c.ax - LEADER - w : c.ax + LEADER
      for (const dy of [0, -(h + gap), h + gap, -2 * (h + gap), 2 * (h + gap)]) {
        const y = c.ay + dy
        const r = { left: x, top: y - h / 2, right: x + w, bottom: y + h / 2 }
        if (clear(r)) {
          spot = { id: c.id, x, y, ax: c.ax, ay: c.ay, side }
          boxes.push(r)
          break search
        }
      }
    }
    if (spot) placed.push(spot)
  }
  return placed
}
