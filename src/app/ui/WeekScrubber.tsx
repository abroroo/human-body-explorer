import { useEffect, useRef, useState } from 'react'
import { useApp } from '../../core/store'
import { tr } from '../../core/types'
import { damp } from '../../design/motion'
import { feedback } from '../../feedback'
import { getSceneWeek, useSceneWeek } from '../../shared/selectors'
import { KEY_WEEKS } from '../../shared/types'
import { clampWeek, WEEK_MAX, WEEK_MIN } from '../../shared/week'
import { completedWeeks, detentAt, detentWeek } from '../derive'
import { APP_UI, fmt } from '../i18n'
import './scrubber.css'

const SPAN = WEEK_MAX - WEEK_MIN
const frac = (w: number) => (clampWeek(w) - WEEK_MIN) / SPAN
const TICKS = Array.from({ length: SPAN + 1 }, (_, i) => WEEK_MIN + i)

/**
 * The 40-week body's control: dragging scrubs useApp.scrubWeek live (the anatomy grows under the
 * finger), with soft detents and a tick at the key weeks. The finger position, the drag flag and
 * the handle's settle animation are transient UI of this component.
 *
 * `onRelease` gets the week when the finger lifts (or a key sets one): "drag to now" turns it into
 * the due date; at home the scrubbed week simply stays until "back to now".
 */
export function WeekScrubber({ variant, onRelease }: { variant: 'hero' | 'compact'; onRelease?: (week: number) => void }) {
  const lang = useApp((s) => s.lang)
  const week = useSceneWeek()
  const track = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const handle = useRef<HTMLDivElement>(null)
  const fill = useRef<HTMLDivElement>(null)
  const drag = useRef({ id: -1, detent: null as number | null, value: week })
  const [dragging, setDragging] = useState(false)

  // the handle eases to where the week is; it never jumps (a release settles with damp)
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let shown = frac(getSceneWeek())
    const tick = (now: number) => {
      const target = frac(drag.current.id >= 0 ? drag.current.value : getSceneWeek())
      shown = drag.current.id >= 0 ? target : damp(shown, target, 14, Math.min(0.1, (now - last) / 1000))
      last = now
      const w = inner.current?.clientWidth ?? 0
      if (handle.current) handle.current.style.transform = `translateX(${(shown * w).toFixed(1)}px)`
      if (fill.current) fill.current.style.transform = `scaleX(${shown.toFixed(4)})`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const weekAt = (clientX: number) => {
    const r = inner.current!.getBoundingClientRect()
    return detentWeek(WEEK_MIN + ((clientX - r.left) / Math.max(1, r.width)) * SPAN)
  }

  const move = (w: number) => {
    drag.current.value = w
    const k = detentAt(w)
    if (k !== null && k !== drag.current.detent) feedback('detent', 'detent')
    drag.current.detent = k
    useApp.getState().setScrubWeek(w)
  }

  const end = () => {
    if (drag.current.id < 0) return
    drag.current.id = -1
    setDragging(false)
    onRelease?.(drag.current.value)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    const now = completedWeeks(getSceneWeek())
    const step: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 4, PageDown: -4 }
    let next: number | null = null
    if (e.key in step) next = now + step[e.key]
    else if (e.key === 'Home') next = WEEK_MIN
    else if (e.key === 'End') next = WEEK_MAX
    if (next === null) return
    e.preventDefault()
    next = clampWeek(next)
    if (KEY_WEEKS.includes(next as never)) feedback('detent', 'detent')
    useApp.getState().setScrubWeek(next)
    onRelease?.(next)
  }

  const shown = completedWeeks(week)
  return (
    <div className={`app-scrub app-scrub--${variant} ${dragging ? 'is-dragging' : ''}`}>
      <div
        ref={track}
        className="app-scrub-track"
        role="slider"
        tabIndex={0}
        aria-label={tr(APP_UI.weekSlider, lang)}
        aria-valuemin={WEEK_MIN}
        aria-valuemax={WEEK_MAX}
        aria-valuenow={shown}
        aria-valuetext={fmt(tr(APP_UI.weekN, lang), { n: shown })}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { id: e.pointerId, detent: detentAt(getSceneWeek()), value: getSceneWeek() }
          setDragging(true)
          move(weekAt(e.clientX))
        }}
        onPointerMove={(e) => {
          if (e.pointerId === drag.current.id) move(weekAt(e.clientX))
        }}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div ref={inner} className="app-scrub-inner">
        <div className="app-scrub-rail">
          <div ref={fill} className="app-scrub-fill" />
        </div>
        <div className="app-scrub-ticks" aria-hidden="true">
          {TICKS.map((w) => (
            <i key={w} className={KEY_WEEKS.includes(w as never) ? 'key' : ''} style={{ left: `${frac(w) * 100}%` }} />
          ))}
        </div>
        {variant === 'hero' && (
          <div className="app-scrub-labels" aria-hidden="true">
            {KEY_WEEKS.map((w) => (
              <span key={w} className={`app-num ${shown === w ? 'on' : ''}`} style={{ left: `${frac(w) * 100}%` }}>
                {w}
              </span>
            ))}
          </div>
        )}
        <div ref={handle} className="app-scrub-handle" aria-hidden="true">
          <span />
        </div>
        </div>
      </div>
    </div>
  )
}
