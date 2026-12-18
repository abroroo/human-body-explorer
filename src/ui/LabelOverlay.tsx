import { useEffect, useLayoutEffect, useRef } from 'react'
import { labelLayout, useLabelIds } from '../core/labels'
import { useApp } from '../core/store'
import { tr } from '../core/types'
import { ORGAN_BY_ID } from '../systems/registry'
import { MICRO_LABELS } from '../micro/labels'
import { inside, keepOut } from '../app/labelPlan'

const info = (id: string) => ORGAN_BY_ID[id] ?? MICRO_LABELS[id]

const GAP = 12

/**
 * The screen edge a panel hugs: a wide panel covers the top or the bottom; a narrow one against a
 * side of the screen covers that side (a desktop's side sheet); a narrow one in the middle (a bar
 * centred at the bottom of a desktop) covers the top or the bottom.
 */
export function nearestEdge(r: { left: number; right: number; top: number; bottom: number; width: number }, W: number, H: number) {
  const atSide = r.left < W * 0.1 || r.right > W * 0.9
  if (r.width > W * 0.6 || !atSide) return (r.top + r.bottom) / 2 > H / 2 ? 'bottom' : 'top'
  return (r.left + r.right) / 2 > W / 2 ? 'right' : 'left'
}

/** a label, its leader and its dot, hidden at once (no fade over a panel that just arrived) */
function hide(box: HTMLElement, path: SVGElement, dot: SVGElement) {
  box.style.visibility = 'hidden'
  path.style.visibility = 'hidden'
  dot.style.visibility = 'hidden'
  box.style.opacity = '0'
}

/**
 * Keeps labels (and, through CameraRig, the view centre) out of the panels on screen. Panels carry
 * `data-avoid`, either with the edge they cover (`top | bottom | left | right`) or empty to let their position decide (a sheet
 * at the bottom of a phone is a side panel on a desktop). Hidden or empty panels are ignored.
 */
function measurePanels() {
  const W = window.innerWidth, H = window.innerHeight
  let left = 0, right = 0, top = 0, bottom = 0
  const add = (edge: string | undefined, r: DOMRect | undefined) => {
    if (!r || r.width <= 0 || r.height <= 0) return
    if (edge === 'left') left = Math.max(left, r.right)
    else if (edge === 'right') right = Math.max(right, W - r.left)
    else if (edge === 'top') top = Math.max(top, r.bottom)
    else if (edge === 'bottom') bottom = Math.max(bottom, H - r.top)
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-avoid]')) {
    const r = el.getBoundingClientRect()
    add(el.dataset.avoid || nearestEdge(r, W, H), r)
  }
  // small controls over the scene that labels keep clear of
  keepOut.length = 0
  for (const el of document.querySelectorAll<HTMLElement>('[data-keepout]')) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) keepOut.push({ left: r.left - 6, top: r.top - 6, right: r.right + 6, bottom: r.bottom + 6 })
  }
  const m = labelLayout.margins
  m.left = left + GAP
  m.right = right + GAP
  m.top = top > 0 ? top + GAP : 64
  m.bottom = bottom > 0 ? bottom + GAP : 56
}

/** DOM side of the label system: boxes + SVG leader lines, positioned every animation frame. */
export function LabelOverlay() {
  const ids = useLabelIds((s) => s.ids)
  const lang = useApp((s) => s.lang)
  const selected = useApp((s) => s.selected)
  const boxes = useRef(new Map<string, HTMLDivElement>())
  const lines = useRef(new Map<string, SVGPathElement>())
  const dots = useRef(new Map<string, SVGCircleElement>())

  // measure label widths whenever the set or the language changes
  useLayoutEffect(() => {
    for (const [id, el] of boxes.current) labelLayout.widths.set(id, el.offsetWidth)
  }, [ids, lang])

  useEffect(() => {
    let raf = 0
    const tick = () => {
      measurePanels()
      for (const id of ids) {
        const p = labelLayout.pos.get(id)
        const box = boxes.current.get(id), path = lines.current.get(id), dot = dots.current.get(id)
        if (!box || !path || !dot) continue
        if (!p || !p.visible) {
          hide(box, path, dot)
          continue
        }
        const w = labelLayout.widths.get(id) ?? box.offsetWidth
        const h = labelLayout.height
        // the layout was planned a frame ago: check box and anchor against the panels as they are
        // now, so a panel that just opened is never drawn over, not even for a frame
        const m = labelLayout.margins
        const free = { left: m.left, top: m.top, right: window.innerWidth - m.right, bottom: window.innerHeight - m.bottom }
        const r = { left: p.x, top: p.y - h / 2, right: p.x + w, bottom: p.y + h / 2 }
        const out =
          !inside(free, p.ax, p.ay) ||
          r.left < free.left - 1 || r.right > free.right + 1 || r.top < free.top - 1 || r.bottom > free.bottom + 1 ||
          keepOut.some((k) => inside(k, p.ax, p.ay) || (r.left < k.right && r.right > k.left && r.top < k.bottom && r.bottom > k.top))
        if (out) {
          hide(box, path, dot)
          continue
        }
        box.style.visibility = ''
        path.style.visibility = ''
        dot.style.visibility = ''
        box.style.opacity = '1'
        box.style.transform = `translate(${p.x.toFixed(1)}px, ${(p.y - h / 2).toFixed(1)}px)`
        const ex = p.side === 'l' ? p.x + w : p.x
        const elbow = p.side === 'l' ? ex + 12 : ex - 12
        path.setAttribute('d', `M${ex.toFixed(1)},${p.y.toFixed(1)} L${elbow.toFixed(1)},${p.y.toFixed(1)} L${p.ax.toFixed(1)},${p.ay.toFixed(1)}`)
        path.style.opacity = '1'
        dot.setAttribute('cx', p.ax.toFixed(1))
        dot.setAttribute('cy', p.ay.toFixed(1))
        dot.style.opacity = '1'
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [ids])

  return (
    <div className="label-layer" aria-hidden>
      <svg className="label-lines">
        {ids.map((id) => (
          <g key={id} className={selected === id ? 'sel' : ''}>
            <path ref={(el) => { if (el) lines.current.set(id, el); else lines.current.delete(id) }} />
            <circle r={2.6} ref={(el) => { if (el) dots.current.set(id, el); else dots.current.delete(id) }} />
          </g>
        ))}
      </svg>
      {ids.map((id) => (
        <div
          key={id}
          className={`label ${selected === id ? 'sel' : ''} ${ORGAN_BY_ID[id] ? '' : 'static'}`}
          style={{ borderColor: info(id)?.color }}
          ref={(el) => { if (el) boxes.current.set(id, el); else boxes.current.delete(id) }}
          onClick={() => ORGAN_BY_ID[id] && useApp.getState().select(id)}
        >
          <i style={{ background: info(id)?.color }} />
          {tr(info(id)?.name, lang)}
        </div>
      ))}
    </div>
  )
}
