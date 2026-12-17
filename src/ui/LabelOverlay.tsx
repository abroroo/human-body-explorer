import { useEffect, useLayoutEffect, useRef } from 'react'
import { labelLayout, useLabelIds } from '../core/labels'
import { useApp } from '../core/store'
import { tr } from '../core/types'
import { ORGAN_BY_ID } from '../systems/registry'
import { MICRO_LABELS } from '../micro/labels'

const info = (id: string) => ORGAN_BY_ID[id] ?? MICRO_LABELS[id]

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
      // keep labels out of the UI panels
      const side = document.querySelector('.sidebar')?.getBoundingClientRect()
      const info = document.querySelector('.info-panel')?.getBoundingClientRect()
      const bar = document.querySelector('.tour-bar')?.getBoundingClientRect()
      labelLayout.margins.left = Math.max(0, side && side.width > 0 ? side.right : 0) + 12
      labelLayout.margins.right = (info && info.width > 0 ? window.innerWidth - info.left : 0) + 12
      labelLayout.margins.bottom = bar && bar.height > 0 ? window.innerHeight - bar.top + 12 : 56
      for (const id of ids) {
        const p = labelLayout.pos.get(id)
        const box = boxes.current.get(id), path = lines.current.get(id), dot = dots.current.get(id)
        if (!box || !path || !dot) continue
        if (!p || !p.visible) {
          box.style.opacity = '0'
          path.style.opacity = '0'
          dot.style.opacity = '0'
          continue
        }
        const w = labelLayout.widths.get(id) ?? box.offsetWidth
        const h = labelLayout.height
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
