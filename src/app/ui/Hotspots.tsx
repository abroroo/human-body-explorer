import { useEffect, useRef } from 'react'
import { labelLayout } from '../../core/labels'
import { useApp } from '../../core/store'
import { tr } from '../../core/types'
import { useSceneWeek } from '../../shared/selectors'
import type { BodyRegion } from '../../shared/types'
import { completedWeeks } from '../derive'
import { actions } from '../flow'
import { hotspotLayout, type HotspotId } from '../hotspots'
import { APP_UI, fmt, REGION_NAME } from '../i18n'
import './hotspots.css'

/**
 * Buttons that sit on the 3D body: the baby (home) and the body regions ("Where do you feel it?").
 * Positions come from the canvas each frame (hotspots.ts) and are written straight to the DOM.
 */
export function Hotspots({ baby, regions, region, babyDot }: { baby: boolean; regions: BodyRegion[]; region: BodyRegion | null; babyDot: boolean }) {
  const lang = useApp((s) => s.lang)
  const week = completedWeeks(useSceneWeek())
  const els = useRef(new Map<HotspotId, HTMLButtonElement>())

  useEffect(() => {
    let raf = 0
    const tick = () => {
      // a target under a panel (the header, a sheet) cannot be seen or tapped: hide it
      const m = labelLayout.margins
      const bottom = window.innerHeight - m.bottom + 8
      for (const [id, el] of els.current) {
        const p = hotspotLayout.get(id)
        if (!p) continue
        el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`
        el.dataset.visible = p.visible && p.y > m.top && p.y < bottom ? '1' : '0'
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const bind = (id: HotspotId) => (el: HTMLButtonElement | null) => {
    if (el) els.current.set(id, el)
    else els.current.delete(id)
  }

  return (
    <div className="app-hotspots">
      {baby && (
        <button ref={bind('baby')} className="app-hotspot app-hotspot--baby" onClick={() => actions.openCard({ kind: 'baby' })} aria-label={fmt(tr(APP_UI.babyHotspot, lang), { n: week })}>
          <span className="app-hotspot-glow" aria-hidden="true" />
          {babyDot && <span className="app-dot app-hotspot-dot" aria-hidden="true" />}
        </button>
      )}
      {regions.map((r) => (
        <button
          key={r}
          ref={bind(r)}
          className={`app-hotspot app-hotspot--region ${region === r ? 'on' : ''}`}
          onClick={() => actions.openCard({ kind: 'body', region: r })}
          aria-pressed={region === r}
        >
          <span className="app-hotspot-ring" aria-hidden="true" />
          <span className="app-hotspot-label">{tr(REGION_NAME[r], lang)}</span>
        </button>
      ))}
    </div>
  )
}
