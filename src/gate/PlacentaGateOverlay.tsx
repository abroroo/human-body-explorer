import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { GATE_FACTS } from '../content'
import { useApp } from '../core/store'
import { tr, type L10n, type Lang } from '../core/types'
import { damp, ease, motionDuration, staggerDelay, usePrefersReducedMotion } from '../design/motion'
import { DAMPING, DURATION, SPACE } from '../design/tokens'
import { typeset } from '../design/typeset'
import { feedback, haptic, playCue } from '../feedback'
import { SUBSTANCE_INFO } from '../shared/substances'
import { GATE_SUBSTANCES, type GateSubstanceId } from '../shared/types'
import { behaviourOf, levelAt, LEVEL_SPAN } from './behaviour'
import { followTo, LIFT_MOUSE, LIFT_TOUCH, MAGNET, SLOP, stretchFor, type FollowPoint } from './drag'
import './gate.css'
import { GATE_UI } from './i18n'
import { useGate } from './store'
import { gateView, overVillus, resetGateView } from './view'

/**
 * DOM overlay of the placenta gate: the tray of six substances to drag onto the villus, the
 * one-sentence result (content from E, read at render time) and, where the spec's table speaks
 * about levels, a quiet mother / baby level glyph. The shell renders it while
 * useApp.tour.id === GATE_TOUR_ID.
 *
 * The input is the visual: the substance itself is dragged (pointer events, so touch, pen and
 * mouse alike). It lifts above the finger, follows it (DAMPING.follow), stretches a little along
 * its motion, swells and is drawn in over the villus, and settles back home (DAMPING.settle) if let
 * go elsewhere. A tap without a drag only shows
 * where to drag to. Keyboard and assistive tech reach an invisible send button stacked over each
 * substance (pointer-events: none, so it never takes a sighted tap or drag): activating it, with
 * Enter, Space or a screen reader's double-tap, sends the substance flying to the villus, and the
 * result is announced.
 *
 * Only useGate is shared state. The drag itself (pointer, spring, ghost) is transient and lives
 * here, in refs, animated outside React.
 */
type GhostMode = 'hidden' | 'follow' | 'return' | 'absorb' | 'fly'

/** when the panel docks to the side (gate.css: short landscape screens) */
const SIDE_PANEL = '(orientation: landscape) and (max-height: 540px)'

interface Drag {
  id: GateSubstanceId
  pointerId: number
  sx: number
  sy: number
  lift: number
  dragging: boolean
  tile: HTMLElement
}

interface Ghost extends FollowPoint {
  mode: GhostMode
  tx: number
  ty: number
  scale: number
  opacity: number
  /** fly (keyboard path): from, start time, duration */
  fx: number
  fy: number
  ft: number
  fd: number
  over: boolean
  last: number
}

const homeOf = (tile: HTMLElement) => {
  const orb = tile.querySelector('.gate-orb') ?? tile
  const r = orb.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

export function PlacentaGateOverlay() {
  const lang = useApp((s) => s.lang)
  const gate = useGate((s) => s.state)
  const reduced = usePrefersReducedMotion()
  const [held, setHeld] = useState<GateSubstanceId | null>(null)
  const [hopping, setHopping] = useState<GateSubstanceId | null>(null)
  const [over, setOver] = useState(false)

  const ghostEl = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const ghost = useRef<Ghost>({ mode: 'hidden', x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, scale: 1, opacity: 0, fx: 0, fy: 0, ft: 0, fd: 0, over: false, last: 0 })
  const home = useRef({ x: 0, y: 0 })
  const raf = useRef(0)
  const reducedRef = useRef(reduced)
  reducedRef.current = reduced
  const titleEl = useRef<HTMLHeadingElement>(null)
  const headEl = useRef<HTMLDivElement>(null)
  const panelEl = useRef<HTMLElement>(null)
  const trayEl = useRef<HTMLDivElement>(null)
  const capOuter = useRef<HTMLDivElement>(null)
  const capInner = useRef<HTMLDivElement>(null)
  const capHeight = useRef(0)

  // --- the ghost: the dragged substance, animated outside React ---------------------------------
  const tick = (now: number) => {
    raf.current = 0
    const g = ghost.current
    const el = ghostEl.current
    if (!el || g.mode === 'hidden') {
      if (el) el.style.opacity = '0'
      return
    }
    const dt = Math.min(0.05, Math.max(0.001, g.last ? (now - g.last) / 1000 : 1 / 60))
    g.last = now
    const red = reducedRef.current
    let targetScale = 1
    if (g.mode === 'follow') {
      targetScale = g.over ? 1.5 : 1.32
      // over the villus it is drawn a little toward its middle
      const t = gateView.target
      const tx = g.over && t.ok ? g.tx + (t.cx - g.tx) * MAGNET : g.tx
      const ty = g.over && t.ok ? g.ty + (t.cy - g.ty) * MAGNET : g.ty
      followTo(g, tx, ty, dt)
      g.opacity = damp(g.opacity, 1, DAMPING.follow, dt)
    } else if (g.mode === 'return') {
      // let go elsewhere: it settles back into its place in the tray
      followTo(g, home.current.x, home.current.y, dt, DAMPING.settle * (red ? 3 : 1))
      if (Math.hypot(g.x - home.current.x, g.y - home.current.y) < 1.2) {
        g.mode = 'hidden'
        setHeld(null)
      }
    } else if (g.mode === 'absorb') {
      // let go on the villus: it slips into the mother's blood beside it and dissolves there,
      // leaving faster than it came
      targetScale = 0.3
      followTo(g, g.tx, g.ty, dt, DAMPING.follow)
      g.opacity = damp(g.opacity, 0, 1 / (DURATION.quick * 0.35), dt)
      if (g.opacity < 0.02) {
        g.mode = 'hidden'
        setHeld(null)
      }
    } else if (g.mode === 'fly') {
      const f = Math.min(1, (now - g.ft) / (g.fd * 1000))
      const k = red ? f : ease.inOut(f)
      g.x = g.fx + (g.tx - g.fx) * k
      // an arc, as if tossed toward the villus
      g.y = g.fy + (g.ty - g.fy) * k - (red ? 0 : Math.sin(Math.PI * k) * 70)
      targetScale = 1.32 + 0.18 * k
      g.opacity = damp(g.opacity, 1, DAMPING.follow, dt)
      if (f >= 1) landFly()
    }
    g.scale = damp(g.scale, targetScale, DAMPING.follow, dt)
    // lean into the motion: stretch along the velocity, a touch
    const st = red ? 0 : stretchFor(g.vx, g.vy)
    const ang = Math.atan2(g.vy, g.vx)
    el.style.opacity = g.opacity.toFixed(3)
    el.style.transform =
      `translate3d(${g.x.toFixed(1)}px, ${g.y.toFixed(1)}px, 0) translate(-50%, -50%) ` +
      `rotate(${ang.toFixed(3)}rad) scale(${(g.scale * (1 + st)).toFixed(3)}, ${(g.scale * (1 - st)).toFixed(3)}) rotate(${(-ang).toFixed(3)}rad)`
    gateView.pointer.x = g.x
    gateView.pointer.y = g.y
    if (g.mode !== 'hidden') raf.current = requestAnimationFrame(tick)
    else el.style.opacity = '0'
  }
  const run = () => {
    if (!raf.current) {
      ghost.current.last = 0
      raf.current = requestAnimationFrame(tick)
    }
  }

  const showGhostAt = (id: GateSubstanceId, tile: HTMLElement) => {
    ghostEl.current?.style.setProperty('--gate-c', SUBSTANCE_INFO[id].color)
    const h = homeOf(tile)
    home.current = h
    Object.assign(ghost.current, { x: h.x, y: h.y, vx: 0, vy: 0, tx: h.x, ty: h.y, scale: 1, opacity: 0.6, over: false })
    setHeld(id)
  }

  const setOverState = (on: boolean) => {
    const g = ghost.current
    if (on === g.over) return
    g.over = on
    gateView.pointer.over = on
    setOver(on)
    if (on) haptic('detent')
  }

  // --- pointer: the drag -------------------------------------------------------------------------
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>, id: GateSubstanceId) => {
    if (drag.current || ghost.current.mode === 'fly' || (e.pointerType === 'mouse' && e.button !== 0)) return
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* not capturable (a synthetic event): the drag still works while the pointer stays on it */
    }
    drag.current = {
      id,
      pointerId: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      lift: e.pointerType === 'mouse' ? LIFT_MOUSE : LIFT_TOUCH,
      dragging: false,
      tile: e.currentTarget,
    }
  }

  const beginDrag = (d: Drag) => {
    if (!useGate.getState().pick(d.id)) return false
    d.dragging = true
    feedback('pick', 'select')
    showGhostAt(d.id, d.tile)
    ghost.current.mode = 'follow'
    gateView.pointer.active = true
    run()
    return true
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || e.pointerId !== d.pointerId) return
    if (!d.dragging) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < SLOP) return
      if (!beginDrag(d)) {
        drag.current = null
        return
      }
    }
    const g = ghost.current
    g.tx = e.clientX
    g.ty = e.clientY - d.lift
    setOverState(overVillus(g.tx, g.ty))
  }

  const endDrag = (e: ReactPointerEvent<HTMLDivElement> | null, cancelled: boolean) => {
    const d = drag.current
    if (!d || (e && e.pointerId !== d.pointerId)) return
    drag.current = null
    gateView.pointer.active = false
    if (!d.dragging) {
      if (!cancelled) nudge(d.id)
      return
    }
    const g = ghost.current
    const onVillus = !cancelled && overVillus(g.tx, g.ty)
    setOverState(false)
    if (onVillus) {
      settleBeside(g.x, g.y)
      useGate.getState().drop(true)
      g.mode = 'absorb'
      meetFeedback()
    } else {
      // let go elsewhere: no cue, the settle back home says it
      useGate.getState().drop(false)
      g.mode = 'return'
    }
    run()
  }

  /** a tap without a drag: show where it goes instead of doing it for the user */
  const nudge = (id: GateSubstanceId) => {
    gateView.nudge = performance.now()
    setHopping(id)
    playCue('tap')
    window.setTimeout(() => setHopping((h) => (h === id ? null : h)), 700)
  }

  // --- keyboard and assistive tech: send it to the villus ------------------------------------------
  /**
   * Activation of a substance's send button: Enter or Space, a screen reader's double-tap
   * (VoiceOver, TalkBack), switch control. The button takes no pointer input (pointer-events: none),
   * so a sighted tap or drag always reaches the visible substance beneath it instead.
   */
  const send = (e: ReactMouseEvent<HTMLButtonElement>, id: GateSubstanceId) => {
    if (drag.current || ghost.current.mode === 'fly') return
    const chip = e.currentTarget.nextElementSibling as HTMLElement | null
    const t = gateView.target
    if (!chip || !t.ok || !useGate.getState().pick(id)) return
    feedback('pick', 'select')
    showGhostAt(id, chip)
    const g = ghost.current
    Object.assign(g, { mode: 'fly', fx: g.x, fy: g.y, ft: performance.now(), fd: reducedRef.current ? motionDuration('scene', true) : DURATION.scene * 0.5 })
    settleBeside(g.x, t.cy - t.ry * 0.2)
    run()
  }

  const landFly = () => {
    const g = ghost.current
    gateView.drop.x = g.tx
    gateView.drop.y = g.ty
    useGate.getState().drop(true)
    g.mode = 'absorb'
    meetFeedback()
  }

  /**
   * A drop lands in the mother's blood beside the villus, on the side it was let go: in front of
   * the cut-open middle it would look as if it were already on the baby's side.
   */
  const settleBeside = (x: number, y: number) => {
    const t = gateView.target
    const g = ghost.current
    const side = x < t.cx ? -1 : 1
    g.tx = t.cx + side * (t.rx + 26)
    g.ty = Math.min(t.cy + t.ry * 0.55, Math.max(t.cy - t.ry * 0.8, y))
    gateView.drop.x = g.tx
    gateView.drop.y = g.ty
  }

  /** one cue when the substance meets the villus: it crosses, or (a blocked kind) bounces off */
  const meetFeedback = () => {
    const s = useGate.getState().state
    const crosses = s.kind === 'crossing' && behaviourOf(s.substance).transport.getsThrough > 0
    feedback(crosses ? 'cross' : 'bounce', 'success')
  }

  // --- close ---------------------------------------------------------------------------------------
  const close = () => {
    useGate.getState().reset()
    playCue('close')
    useApp.getState().exitTour()
  }

  const cancelDrag = () => {
    const d = drag.current
    if (!d?.dragging) return false
    drag.current = null
    gateView.pointer.active = false
    setOverState(false)
    useGate.getState().drop(false)
    ghost.current.mode = 'return'
    run()
    try {
      d.tile.releasePointerCapture(d.pointerId)
    } catch {
      /* already released */
    }
    return true
  }

  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {})
  keyHandler.current = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    if (cancelDrag()) {
      e.stopPropagation()
      return
    }
    if (ghost.current.mode !== 'fly') close()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandler.current(e)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // the part of the screen the header and the panel leave free, for the scene to fit the villus in.
  // A bottom panel's height while nothing crosses is what counts (a longer caption may cover the
  // stem a little, rather than the villus jumping each time a result arrives); a side panel (short
  // landscape screens) leaves the left part free.
  useEffect(() => {
    let idleGap = -1
    const measure = () => {
      const head = headEl.current?.getBoundingClientRect()
      const panel = panelEl.current?.getBoundingClientRect()
      const tray = trayEl.current?.getBoundingClientRect()
      if (!panel || !tray) return
      const W = window.innerWidth, H = window.innerHeight
      const f = gateView.free
      const side = window.matchMedia?.(SIDE_PANEL).matches ?? false
      f.top = (head?.bottom ?? 0) + SPACE.sm
      f.left = SPACE.sm
      if (side) {
        f.right = panel.left - SPACE.md
        f.bottom = H - SPACE.sm
      } else {
        if (idleGap < 0 || useGate.getState().state.kind === 'idle') idleGap = tray.top - panel.top
        f.right = W - SPACE.sm
        f.bottom = tray.top - idleGap - SPACE.sm
      }
      f.ok = f.bottom - f.top > 80 && f.right - f.left > 80
    }
    measure()
    window.addEventListener('resize', measure)
    // the panel slides in: measure again where it comes to rest, or the villus would shift later
    const panel = panelEl.current
    const settled = (e: AnimationEvent) => {
      if (e.target === panel) {
        idleGap = -1
        measure()
      }
    }
    panel?.addEventListener('animationend', settled)
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    if (ro && panel) ro.observe(panel)
    return () => {
      window.removeEventListener('resize', measure)
      panel?.removeEventListener('animationend', settled)
      ro?.disconnect()
      gateView.free.ok = false
    }
  }, [])

  // move focus into the gate when it opens (screen readers announce its title; Tab reaches the
  // tray next); clean up when it closes
  useEffect(() => {
    titleEl.current?.focus({ preventScroll: true })
    return () => {
      cancelAnimationFrame(raf.current)
      raf.current = 0
      useGate.getState().reset()
      resetGateView()
    }
  }, [])

  // the result area grows and shrinks smoothly (base duration, standard ease) instead of jumping
  useLayoutEffect(() => {
    const outer = capOuter.current, inner = capInner.current
    if (!outer || !inner) return
    const fit = (animate: boolean) => {
      const next = inner.offsetHeight
      if (next === capHeight.current) return
      if (animate && capHeight.current && !reducedRef.current) {
        outer.style.height = `${capHeight.current}px`
        void outer.offsetHeight
      }
      outer.style.height = `${next}px`
      capHeight.current = next
    }
    fit(true)
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => fit(false))
    ro.observe(inner)
    return () => ro.disconnect()
  })

  const crossing = gate.kind === 'crossing' ? gate.substance : null
  const caption = crossing ? GATE_FACTS[crossing]?.caption.text : null
  const levels = crossing ? behaviourOf(crossing).transport.levels : undefined
  const captionKey = gate.kind === 'crossing' ? `c-${gate.substance}-${dropNumber(gate)}` : gate.kind
  /** every visible string: translated, then typeset (numbers and short Russian words kept with the next word) */
  const t = (text: L10n) => typeset(tr(text, lang), lang)

  return (
    <div className={`gate-root ${reduced ? 'gate-reduced' : ''}`}>
      <header className="gate-head">
        <div ref={headEl} className="gate-head-text">
          <h2 ref={titleEl} className="gate-title" tabIndex={-1}>
            {t(GATE_UI.title)}
          </h2>
          <p className="gate-note">{t(GATE_UI.notToScale)}</p>
        </div>
        <button type="button" className="gate-close" onClick={close} aria-label={tr(GATE_UI.close, lang)}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>

      <section ref={panelEl} className="gate-panel">
        <div ref={capOuter} className="gate-caption" aria-live="polite" aria-atomic="true">
          <div ref={capInner} key={captionKey} className="gate-caption-in">
            {crossing && caption ? (
              <>
                <h3 className="gate-name" style={{ '--gate-c': SUBSTANCE_INFO[crossing].color } as CSSProperties}>
                  <i aria-hidden="true" />
                  {t(SUBSTANCE_INFO[crossing].name)}
                </h3>
                <p className="gate-text">{t(caption)}</p>
                {levels && <Levels keys={levels} color={SUBSTANCE_INFO[crossing].color} lang={lang} reduced={reduced} />}
              </>
            ) : (
              <>
                <p className={`gate-instruction ${hopping ? 'is-nudged' : ''} ${over ? 'is-over' : ''}`}>
                  {t(gate.kind === 'dragging' ? GATE_UI.letGo : GATE_UI.instruction)}
                </p>
                <ul className="gate-legend">
                  <li className="gate-key-mother">{t(GATE_UI.labelMaternal)}</li>
                  <li className="gate-key-layer">{t(GATE_UI.labelLayer)}</li>
                  <li className="gate-key-baby">{t(GATE_UI.labelFetal)}</li>
                </ul>
              </>
            )}
          </div>
        </div>

        <div ref={trayEl} className="gate-tray" role="group" aria-label={tr(GATE_UI.tray, lang)}>
          {GATE_SUBSTANCES.map((id, i) => (
            <div
              key={id}
              className="gate-slot"
              style={{ '--gate-c': SUBSTANCE_INFO[id].color, animationDelay: `${staggerDelay(i, GATE_SUBSTANCES.length).toFixed(3)}s` } as CSSProperties}
            >
              {/* what the keyboard and assistive tech reach: it sends the substance to the villus */}
              <button
                type="button"
                className="gate-send"
                aria-label={tr(SUBSTANCE_INFO[id].name, lang)}
                aria-describedby="gate-send-hint"
                data-send={id}
                onClick={(e) => send(e, id)}
              />
              {/* what the eye and the finger reach: the substance itself, dragged */}
              <div
                className={`gate-chip ${held === id ? 'is-held' : ''} ${crossing === id ? 'is-active' : ''} ${hopping === id ? 'is-hop' : ''}`}
                aria-hidden="true"
                data-substance={id}
                onPointerDown={(e) => onPointerDown(e, id)}
                onPointerMove={onPointerMove}
                onPointerUp={(e) => endDrag(e, false)}
                onPointerCancel={(e) => endDrag(e, true)}
                onLostPointerCapture={(e) => endDrag(e, true)}
                onContextMenu={(e) => e.preventDefault()}
              >
                <span className="gate-orb">
                  <span />
                </span>
                <span className="gate-chip-name">{unbreakable(t(SUBSTANCE_INFO[id].name))}</span>
              </div>
            </div>
          ))}
        </div>
        <p id="gate-send-hint" className="gate-sr">
          {t(GATE_UI.sendHint)}
        </p>
      </section>

      <div ref={ghostEl} className={`gate-ghost ${over ? 'is-over' : ''}`} aria-hidden="true">
        <span className="gate-orb gate-orb-big">
          <span />
        </span>
      </div>
    </div>
  )
}

/** keeps "omega-3" whole when a name wraps (non-breaking hyphen) */
const unbreakable = (s: string) => s.replace(/-/g, '\u2011')

// each drop is a new state object (store.ts), so the caption re-enters even for the same substance
const numbers = new WeakMap<object, number>()
let drops = 0
function dropNumber(s: object) {
  let n = numbers.get(s)
  if (n === undefined) numbers.set(s, (n = ++drops))
  return n
}

/**
 * Mother / baby levels over the first seconds after a drop: shapes from the behaviour table
 * (only where the spec's table speaks about levels), not measurements, so there are no numbers.
 * Decorative for assistive tech: the caption carries the message.
 */
function Levels({ keys, color, lang, reduced }: { keys: { mother: readonly number[]; baby: readonly number[] }; color: string; lang: Lang; reduced: boolean }) {
  const mother = useRef<HTMLSpanElement>(null)
  const baby = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const start = performance.now()
    let id = 0
    const frame = () => {
      const t = reduced ? LEVEL_SPAN : (performance.now() - start) / 1000
      if (mother.current) mother.current.style.transform = `scaleX(${levelAt(keys.mother, t).toFixed(3)})`
      if (baby.current) baby.current.style.transform = `scaleX(${levelAt(keys.baby, t).toFixed(3)})`
      if (t < LEVEL_SPAN) id = requestAnimationFrame(frame)
    }
    id = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(id)
  }, [keys, reduced])
  return (
    <div className="gate-levels" aria-hidden="true" style={{ '--gate-c': color } as CSSProperties}>
      <span className="gate-level gate-level-mother">
        <b>{typeset(tr(GATE_UI.mother, lang), lang)}</b>
        <span className="gate-bar">
          <span ref={mother} />
        </span>
      </span>
      <span className="gate-level gate-level-baby">
        <b>{typeset(tr(GATE_UI.baby, lang), lang)}</b>
        <span className="gate-bar">
          <span ref={baby} />
        </span>
      </span>
    </div>
  )
}
