import { describe, expect, it } from 'vitest'
import { inside, labelBudget, LEADER, planLabels, type Candidate, type PlanInput, type Rect } from './labelPlan'

// a phone: 390 x 844, a header of 80 px and a bottom panel of 120 px
const FREE: Rect = { left: 12, top: 80, right: 378, bottom: 724 }

/** 25 anchors spread over the whole screen, some under the header, the panel or off-screen */
function crowd(): Candidate[] {
  const out: Candidate[] = []
  for (let i = 0; i < 25; i++) out.push({ id: `o${i}`, ax: 20 + ((i * 97) % 370), ay: -40 + ((i * 53) % 900), depth: 10 + (i % 5) })
  return out
}

const input = (over: Partial<PlanInput> = {}): PlanInput => ({
  candidates: crowd(),
  free: FREE,
  keepOut: [],
  width: () => 90,
  height: 24,
  gap: 5,
  budget: labelBudget(390, FREE.bottom - FREE.top),
  shown: new Set(),
  ...over,
})

const box = (p: { x: number; y: number }, w = 90, h = 24): Rect => ({ left: p.x, top: p.y - h / 2, right: p.x + w, bottom: p.y + h / 2 })
const overlaps = (a: Rect, b: Rect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

describe('the label budget', () => {
  it('is about 7 on a phone and more on a wide screen, fewer when the free height is short', () => {
    expect(labelBudget(390, 640)).toBe(7)
    expect(labelBudget(1440, 900)).toBe(14)
    expect(labelBudget(390, 250)).toBe(4)
  })

  it('shows at most the budget, even with 25 candidates', () => {
    const placed = planLabels(input())
    expect(placed.length).toBeGreaterThan(0)
    expect(placed.length).toBeLessThanOrEqual(7)
  })

  it('always keeps a pinned (tapped or focused) organ whose anchor is in view', () => {
    const c = crowd()
    const far = c.find((x) => inside(FREE, x.ax, x.ay, 10) && Math.abs(x.ax - 195) > 120)!
    far.pinned = true
    expect(planLabels(input({ candidates: c })).map((p) => p.id)).toContain(far.id)
  })

  it('keeps what it showed while the view barely changes (no flicker)', () => {
    const first = planLabels(input())
    const shown = new Set(first.map((p) => p.id))
    const nudged = crowd().map((c) => ({ ...c, ax: c.ax + 3, ay: c.ay - 2 }))
    const second = planLabels(input({ candidates: nudged, shown }))
    expect(second.map((p) => p.id).sort()).toEqual([...shown].sort())
  })
})

describe('where labels go', () => {
  it('never labels an anchor outside the free area: under the header, the panel or off-screen', () => {
    for (const p of planLabels(input())) expect(inside(FREE, p.ax, p.ay)).toBe(true)
  })

  it('keeps every label box inside the free area, so no leader line crosses a panel', () => {
    for (const p of planLabels(input())) {
      const b = box(p)
      expect(b.left >= FREE.left && b.right <= FREE.right && b.top >= FREE.top && b.bottom <= FREE.bottom).toBe(true)
    }
  })

  it('places each label beside its own anchor, labels never overlap each other or a keep-out', () => {
    const guide: Rect = { left: 220, top: 80, right: 378, bottom: 130 }
    const placed = planLabels(input({ keepOut: [guide] }))
    placed.forEach((p, i) => {
      const b = box(p)
      expect(Math.abs(p.y - p.ay)).toBeLessThanOrEqual(2 * 29)
      expect(p.side === 'l' ? p.ax - b.right : b.left - p.ax).toBe(LEADER)
      expect(overlaps(b, guide)).toBe(false)
      placed.slice(i + 1).forEach((q) => expect(overlaps(b, box(q))).toBe(false))
    })
  })
})
