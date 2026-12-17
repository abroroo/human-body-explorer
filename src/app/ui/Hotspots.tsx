import { useEffect, useRef, type CSSProperties } from 'react'
import { labelLayout } from '../../core/labels'
import { useApp } from '../../core/store'
import type { L10n } from '../../core/types'
import { useScene, useSceneWeek } from '../../shared/selectors'
import type { BodyRegion, HomeCard } from '../../shared/types'
import { completedWeeks } from '../derive'
import { actions } from '../flow'
import { hotspotLayout, type HotspotId } from '../hotspots'
import { APP_UI, REGION_NAME, t } from '../i18n'
import { Icon, type IconName } from './Icon'
import './hotspots.css'

const HOME_TARGETS: { id: 'baby' | 'body' | 'plate'; icon: IconName; label: L10n; open: HomeCard }[] = [
  { id: 'baby', icon: 'baby', label: APP_UI.baby, open: { kind: 'baby' } },
  { id: 'body', icon: 'body', label: APP_UI.yourBody, open: { kind: 'body', region: null } },
  { id: 'plate', icon: 'plate', label: APP_UI.plate, open: { kind: 'plate' } },
]

/**
 * Buttons that sit on the 3D body: home's three targets (the baby, your body, the plate) and the
 * body regions of "Where do you feel it?". Positions come from the canvas each frame (hotspots.ts)
 * and are written straight to the DOM. Each is a real button (keyboard, screen reader, 56 px touch
 * area), labelled on screen; a label near the right edge turns to the left.
 */
export function Hotspots({
  home,
  regions,
  region,
  dots,
}: {
  home: boolean
  regions: BodyRegion[]
  region: BodyRegion | null
  dots: { baby: boolean; body: boolean }
}) {
  const lang = useApp((s) => s.lang)
  const week = completedWeeks(useSceneWeek())
  const mode = useScene().mode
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
        el.dataset.side = p.x > window.innerWidth * 0.62 ? 'left' : 'right'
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
      {home &&
        HOME_TARGETS.filter((h) => h.id !== 'baby' || mode === 'pregnancy').map((h, i) => {
          const dot = h.id === 'baby' ? dots.baby : h.id === 'body' ? dots.body : false
          const name = h.id === 'baby' ? t(APP_UI.babyHotspot, lang, { n: week }) : t(h.label, lang)
          return (
            <button
              key={h.id}
              ref={bind(h.id)}
              className={`app-hotspot app-anchor app-anchor--${h.id}`}
              style={{ '--i': i } as CSSProperties}
              onClick={() => actions.openCard(h.open)}
              aria-label={dot ? `${name}, ${t(APP_UI.newDot, lang)}` : name}
            >
              <span className="app-anchor-glow" aria-hidden="true" />
              <span className="app-anchor-core" aria-hidden="true">
                <Icon name={h.icon} size={16} />
              </span>
              <span className="app-hotspot-label" aria-hidden="true">
                {t(h.label, lang)}
                {dot && <span className="app-dot" />}
              </span>
            </button>
          )
        })}
      {regions.map((r) => (
        <button
          key={r}
          ref={bind(r)}
          className={`app-hotspot app-hotspot--region ${region === r ? 'on' : ''}`}
          onClick={() => actions.openCard({ kind: 'body', region: r })}
          aria-pressed={region === r}
        >
          <span className="app-hotspot-ring" aria-hidden="true" />
          <span className="app-hotspot-label">{t(REGION_NAME[r], lang)}</span>
        </button>
      ))}
    </div>
  )
}
