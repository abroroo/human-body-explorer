import { useEffect, useRef, useState } from 'react'
import { useApp } from '../../core/store'
import { detentRest, detentTicker, detentWeek } from '../../design/detents'
import { damp, prefersReducedMotion } from '../../design/motion'
import { DAMPING } from '../../design/tokens'
import { feedback } from '../../feedback'
import { getSceneWeek, useSceneWeek } from '../../shared/selectors'
import { KEY_WEEKS } from '../../shared/types'
import { clampWeek, WEEK_MAX, WEEK_MIN } from '../../shared/week'
import { completedWeeks } from '../derive'
import { APP_UI, t } from '../i18n'
import './scrubber.css'

const SPAN = WEEK_MAX - WEEK_MIN
const frac = (w: number) => (clampWeek(w) - WEEK_MIN) / SPAN
const TICKS = Array.from({ length: SPAN + 1 }, (_, i) => WEEK_MIN + i)

/**
 * The 40-week body's control: dragging scrubs useApp.scrubWeek live (the anatomy grows under the
 * finger), with the feel workstream's soft detents and one tick per key week. On release the week
 * settles (damp, DAMPING.settle) to where it rests: the key week when let go inside its detent.
 * The finger's raw week, the tick source and the settle are transient UI of this component.
 *
 * `onRelease` gets the settled week (or the week a key sets): "drag to now" turns it into the due
 * date; at home the scrubbed week simply stays until "back to now".
 */
export function WeekScrubber({ variant, onRelease }: { variant: 'hero' | 'compact'; onRelease?: (week: number) => void }) {
  const lang = useApp((s) => s.lang)
  const week = useSceneWeek()
  const track = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const handle = useRef<HTMLDivElement>(null)
  const fill = useRef<HTMLDivElement>(null)
  const drag = useRef({ id: -1, raw: week, tick: null as ((raw: number) => number | null) | null })
  const settle = useRef(0)
  const [dragging, setDragging] = useState(false)

  // the handle follows the finger while it drags or settles, and eases to any other change
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let shown = frac(getSceneWeek())
    const tick = (now: number) => {
      const target = frac(getSceneWeek())
      const direct = drag.current.id >= 0 || settle.current !== 0
      shown = direct ? target : damp(shown, target, DAMPING.settle, Math.min(0.1, (now - last) / 1000))
      last = now
      const w = inner.current?.clientWidth ?? 0
      if (handle.current) handle.current.style.transform = `translateX(${(shown * w).toFixed(1)}px)`
      if (fill.current) fill.current.style.transform = `scaleX(${shown.toFixed(4)})`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      cancelAnimationFrame(settle.current)
    }
  }, [])

  const rawAt = (clientX: number) => {
    const r = inner.current!.getBoundingClientRect()
    return clampWeek(WEEK_MIN + ((clientX - r.left) / Math.max(1, r.width)) * SPAN)
  }

  const move = (raw: number) => {
    drag.current.raw = raw
    if (drag.current.tick?.(raw) != null) feedback('detent', 'detent')
    useApp.getState().setScrubWeek(detentWeek(raw))
  }

  const stopSettle = () => {
    cancelAnimationFrame(settle.current)
    settle.current = 0
  }

  // the finger lifts: the shown week eases to where it rests, then that week is handed on
  const end = () => {
    if (drag.current.id < 0) return
    drag.current.id = -1
    setDragging(false)
    const rest = clampWeek(detentRest(drag.current.raw))
    const finish = () => {
      settle.current = 0
      useApp.getState().setScrubWeek(rest)
      onRelease?.(rest)
    }
    if (prefersReducedMotion()) return finish()
    let w = getSceneWeek()
    let last = performance.now()
    const step = (now: number) => {
      w = damp(w, rest, DAMPING.settle, Math.min(0.1, (now - last) / 1000))
      last = now
      if (Math.abs(w - rest) < 0.004) return finish()
      useApp.getState().setScrubWeek(w)
      settle.current = requestAnimationFrame(step)
    }
    settle.current = requestAnimationFrame(step)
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
        aria-label={t(APP_UI.weekSlider, lang)}
        aria-valuemin={WEEK_MIN}
        aria-valuemax={WEEK_MAX}
        aria-valuenow={shown}
        aria-valuetext={t(APP_UI.weekN, lang, { n: shown })}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          stopSettle()
          e.currentTarget.setPointerCapture(e.pointerId)
          const raw = rawAt(e.clientX)
          drag.current = { id: e.pointerId, raw, tick: detentTicker(raw) }
          setDragging(true)
          move(raw)
        }}
        onPointerMove={(e) => {
          if (e.pointerId === drag.current.id) move(rawAt(e.clientX))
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
