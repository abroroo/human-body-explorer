import { useEffect, useMemo, useRef } from 'react'
import { JOURNEY_STOPS } from '../../content'
import { fx } from '../../core/fx'
import { useApp } from '../../core/store'
import type { L10n } from '../../core/types'
import { isJourney, type Flow, type Journey } from '../../shared/types'
import { isTourDone } from '../../tours'
import type { Tour } from '../../tours/types'
import { actions, preloadGate } from '../flow'
import { APP_UI, t } from '../i18n'
import { gateOffered } from '../derive'
import { journeyText, stepMagnification } from '../journeyText'
import { cycleSpeed, pause, play, release, speedLabel, stepTo, stopEnd } from '../playback'
import { Icon } from './Icon'
import { LabelsToggle } from './LabelsToggle'
import './journey.css'

interface Marker {
  step: number
  title: L10n
}

/** Stop markers from journey.stops; a journey without stops (a body question) marks each beat. */
export function journeyMarkers(j: Journey): Marker[] {
  if (j.stops.length) return j.stops.map((s) => ({ step: s.step, title: JOURNEY_STOPS[s.id].title }))
  return j.steps.map((s, i) => ({ step: i, title: s.title }))
}

/** Stop markers of any tour: a journey's stops, else each step of a body explorer tour. */
export const tourMarkers = (t: Tour): Marker[] => (isJourney(t) ? journeyMarkers(t) : t.steps.map((s, i) => ({ step: i, title: s.title })))

/** Index of the marker a step belongs to. */
export const markerAt = (markers: Marker[], step: number) => {
  let m = 0
  markers.forEach((x, i) => {
    if (x.step <= step) m = i
  })
  return m
}

/**
 * The bar of every tour (a body explorer tour, a meal journey, a body question): the whole process
 * as a row of named stops (tap any, in any order), progress inside the current one, the step's
 * whole caption, the labels switch, and the viewer's controls, always there: back, play or pause,
 * next, the speed. Nothing moves on unless the viewer pressed play (playback.ts). When the tour has
 * played to the end it offers what comes next. The caption is a live region.
 */
export function JourneyBar({ tour: journey, flow }: { tour: Tour; flow: Flow }) {
  const lang = useApp((s) => s.lang)
  const stepIndex = useApp((s) => s.tour.step)
  const playing = useApp((s) => s.tour.playing)
  const speed = useApp((s) => s.tour.speed)
  useApp((s) => s.tour.epoch) // a new step or stop re-renders (what is held is read from it)
  const step = journey.steps[stepIndex] ?? journey.steps[0]
  const meal = isJourney(journey) && journey.kind === 'meal' ? journey : null
  const markers = useMemo(() => tourMarkers(journey), [journey])
  const current = markerAt(markers, stepIndex)
  const done = isTourDone()
  const fills = useRef<(HTMLSpanElement | null)[]>([])
  const track = useRef<HTMLOListElement>(null)
  const dragId = useRef(-1)

  // progress inside the current stop, every frame (a progress bar: linear by nature)
  useEffect(() => {
    let raf = 0
    const tick = () => {
      const s = useApp.getState().tour.step
      const at = markerAt(markers, s)
      const from = markers[at].step
      const to = at + 1 < markers.length ? markers[at + 1].step : journey.steps.length
      const inStep = Math.min(1, fx.clock.t / Math.max(0.001, fx.clock.duration))
      const k = (s - from + inStep) / Math.max(1, to - from)
      fills.current.forEach((el, i) => {
        if (el) el.style.transform = `scaleX(${i < at ? 1 : i > at ? 0 : Math.min(1, k).toFixed(4)})`
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [journey, markers])

  /** go to stop `i`, play it once and wait at its end */
  const goTo = (i: number) => {
    const k = Math.max(0, Math.min(markers.length - 1, i))
    stepTo(markers[k].step, stopEnd(journey, markers[k].step))
  }

  // the named stop row keeps the current stop in view
  const names = useRef<HTMLOListElement>(null)
  useEffect(() => {
    names.current?.children[current]?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [current])

  const markerFromX = (x: number) => {
    const r = track.current!.getBoundingClientRect()
    return Math.floor(((x - r.left) / Math.max(1, r.width)) * markers.length)
  }

  const replay = () => {
    release()
    useApp.getState().startTour(journey.id)
  }
  const togglePlay = () => {
    if (isTourDone()) replay()
    else if (useApp.getState().tour.playing) pause()
    else play()
  }

  // keyboard: space plays and pauses (arrows turn the body; on the focused track they move between
  // stops; Escape closes: the shell)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (e.key !== ' ' || e.defaultPrevented) return
      if (el && (el.tagName === 'INPUT' || el.tagName === 'BUTTON' || el.getAttribute('role') === 'slider')) return
      e.preventDefault()
      togglePlay()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // a held step (the ending, when to call) offers what comes next at once; so does the end
  const text = journeyText(journey, stepIndex) ?? { kind: 'full' as const, caption: step.caption }
  const settled = done || text.kind === 'held'
  // the end of a meal offers the gate: start loading it
  const offersGate = settled && flow.kind !== 'explore' && !!meal && gateOffered(meal.week)
  useEffect(() => {
    if (offersGate) preloadGate()
  }, [offersGate])

  const position = t(APP_UI.stopOf, lang, { n: current + 1, total: markers.length })
  const mag = stepMagnification(step)
  const whenToCall = text.kind === 'held' && text.role === 'whenToCall'
  return (
    <>
    {mag && (
      <p className="app-mag app-enter" role="note">
        <b className="app-num">{mag}</b> {t(APP_UI.notToScale, lang)}
      </p>
    )}
    <section className="app-journey app-panel app-enter" data-avoid="" aria-label={t(journey.title, lang)}>
      <header className="app-journey-head">
        <p className="app-eyebrow">
          {t(journey.title, lang)} <span className="app-num">· {position}</span>
          {step.clock && <span className="app-num"> · {t(step.clock, lang)}</span>}
        </p>
        <LabelsToggle />
        <button className="app-icon-btn app-journey-close" onClick={actions.closeTour} aria-label={t(APP_UI.closeJourney, lang)}>
          <Icon name="close" />
        </button>
      </header>

      <ol
        ref={track}
        className="app-journey-track"
        role="slider"
        tabIndex={0}
        aria-label={t(APP_UI.stops, lang)}
        aria-valuemin={1}
        aria-valuemax={markers.length}
        aria-valuenow={current + 1}
        aria-valuetext={`${t(markers[current].title, lang)}, ${position}`}
        onKeyDown={(e) => {
          const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0
          if (!d) return
          e.preventDefault()
          goTo(current + d)
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          dragId.current = e.pointerId
          goTo(markerFromX(e.clientX))
        }}
        onPointerMove={(e) => {
          if (e.pointerId !== dragId.current) return
          const i = markerFromX(e.clientX)
          if (i !== markerAt(markers, useApp.getState().tour.step)) goTo(i)
        }}
        onPointerUp={() => (dragId.current = -1)}
        onPointerCancel={() => (dragId.current = -1)}
      >
        {markers.map((m, i) => (
          <li key={i} className={i === current ? 'on' : i < current ? 'past' : ''} title={t(m.title, lang)}>
            <span ref={(el) => void (fills.current[i] = el)} />
          </li>
        ))}
      </ol>

      <ol ref={names} className="app-journey-stops" aria-label={t(APP_UI.stops, lang)}>
        {markers.map((m, i) => (
          <li key={i}>
            <button className={i === current ? 'on' : i < current ? 'past' : ''} aria-current={i === current ? 'step' : undefined} onClick={() => goTo(i)}>
              <span className="app-num">{i + 1}</span> {t(m.title, lang)}
            </button>
          </li>
        ))}
      </ol>

      <div className="app-journey-text">
        <h2 className="app-journey-title">{t(step.title, lang)}</h2>
        {text.kind === 'held' && whenToCall ? (
          <div className="app-call">
            <p className="app-eyebrow">{t(APP_UI.whenToCall, lang)}</p>
            <p className="app-body">{t(text.caption, lang)}</p>
          </div>
        ) : (
          <p className="app-lead">{t(text.caption, lang)}</p>
        )}
      </div>
      {/* screen readers always hear the whole sentence of each step */}
      <p className="app-visually-hidden" aria-live="polite">
        {`${t(step.title, lang)}. ${t(step.caption, lang)}`}
      </p>

      {journey.legend && journey.legend.length > 0 && (
        <ul className="app-journey-legend" aria-hidden="true">
          {journey.legend.map((l, i) => (
            <li key={i}>
              <i style={{ background: l.color }} />
              {t(l.label, lang)}
            </li>
          ))}
        </ul>
      )}

      <div className="app-journey-controls" role="group" aria-label={t(APP_UI.playback, lang)}>
        <button className="app-icon-btn" onClick={() => goTo(current - 1)} disabled={current === 0} aria-label={t(APP_UI.prevStop, lang)}>
          <Icon name="prev" />
        </button>
        <button
          className="app-icon-btn app-journey-play"
          onClick={togglePlay}
          aria-label={t(done ? APP_UI.replay : playing ? APP_UI.pause : APP_UI.play, lang)}
        >
          <Icon name={done ? 'replay' : playing ? 'pause' : 'play'} />
        </button>
        <button className="app-icon-btn" onClick={() => goTo(current + 1)} disabled={current === markers.length - 1} aria-label={t(APP_UI.nextStop, lang)}>
          <Icon name="next" />
        </button>
        <button className="app-btn app-journey-speed app-num" onClick={cycleSpeed} aria-label={t(APP_UI.speedIs, lang, { s: speedLabel(speed) })}>
          {speedLabel(speed)}
        </button>
      </div>

      {settled && (
        <div className="app-journey-actions app-enter">
          {offersGate ? (
            <button className="app-btn app-btn--primary app-journey-next" onClick={actions.openGate}>
              {t(APP_UI.whatCrosses, lang)}
            </button>
          ) : whenToCall ? (
            <button className="app-btn app-btn--primary app-journey-next" onClick={actions.showRedFlags}>
              {t(APP_UI.somethingWrong, lang)}
            </button>
          ) : (
            <button className="app-btn app-btn--primary app-journey-next" onClick={actions.closeTour}>
              {t(APP_UI.done, lang)}
            </button>
          )}
        </div>
      )}
    </section>
    </>
  )
}
