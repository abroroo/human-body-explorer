import { useEffect, useRef } from 'react'
import { fx } from '../core/fx'
import { UI } from '../core/i18n'
import { useApp } from '../core/store'
import { tr } from '../core/types'
import { TOUR_BY_ID } from '../tours'

export function TourBar() {
  const lang = useApp((s) => s.lang)
  const tour = useApp((s) => s.tour)
  const t = tour.id ? TOUR_BY_ID[tour.id] : null
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let raf = 0
    const tick = () => {
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, fx.clock.t / Math.max(0.001, fx.clock.duration))})`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useApp.getState()
      if (!s.tour.id || (e.target as HTMLElement)?.tagName === 'INPUT') return
      const n = TOUR_BY_ID[s.tour.id].steps.length
      if (e.key === ' ') { e.preventDefault(); s.setPlaying(!s.tour.playing) }
      if (e.key === 'ArrowRight' && s.tour.step < n - 1) s.setStep(s.tour.step + 1)
      if (e.key === 'ArrowLeft' && s.tour.step > 0) s.setStep(s.tour.step - 1)
      if (e.key === 'Escape') s.exitTour()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!t) return null
  const step = t.steps[tour.step]
  const s = useApp.getState()
  const last = tour.step === t.steps.length - 1
  const done = last && !tour.playing && fx.clock.t >= step.duration - 0.01

  return (
    <div className="tour-bar">
      {t.timeline && (
        <div className="timeline">
          {t.timeline.map((st, i) => {
            const active = st.steps.includes(tour.step)
            const past = Math.max(...st.steps) < tour.step
            return (
              <button
                key={i}
                className={`stage ${active ? 'on' : ''} ${past ? 'past' : ''}`}
                style={{ ['--c' as string]: st.color }}
                onClick={() => s.setStep(st.steps[0])}
              >
                <b>{tr(st.label, lang)}</b>
                <small>{tr(st.time, lang)}</small>
              </button>
            )
          })}
        </div>
      )}
      <div className="caption">
        <div className="head">
          <span className="tname">{t.icon} {tr(t.title, lang)}</span>
          <span className="count">
            {tr(UI.step, lang)} {tour.step + 1} {tr(UI.of, lang)} {t.steps.length}
          </span>
          {step.clock && <span className="clock">⏱ {tr(step.clock, lang)}</span>}
        </div>
        <h3>{tr(step.title, lang)}</h3>
        <p>{tr(step.caption, lang)}</p>
        {t.legend && (
          <div className="legend">
            {t.legend.map((l, i) => (
              <span key={i}><i style={{ background: l.color }} />{tr(l.label, lang)}</span>
            ))}
          </div>
        )}
      </div>
      <div className="progress"><div ref={bar} /></div>
      <div className="controls">
        <button onClick={() => s.setStep(Math.max(0, tour.step - 1))} disabled={tour.step === 0} title={tr(UI.back, lang)}>⏮ {tr(UI.back, lang)}</button>
        {done ? (
          <button className="primary" onClick={() => s.startTour(t.id)}>↻ {tr(UI.restart, lang)}</button>
        ) : (
          <button className="primary" onClick={() => s.setPlaying(!tour.playing)}>
            {tour.playing ? `❚❚ ${tr(UI.pause, lang)}` : `▶ ${tr(UI.play, lang)}`}
          </button>
        )}
        <button onClick={() => s.setStep(Math.min(t.steps.length - 1, tour.step + 1))} disabled={last} title={tr(UI.next, lang)}>{tr(UI.next, lang)} ⏭</button>
        <label className="speed">
          {tr(UI.speed, lang)}
          <input type="range" min={0.25} max={3} step={0.25} value={tour.speed} onChange={(e) => s.setSpeed(parseFloat(e.target.value))} />
          <span>{tour.speed.toFixed(2).replace(/0$/, '')}×</span>
        </label>
        <div className="dots">
          {t.steps.map((_, i) => (
            <button key={i} className={i === tour.step ? 'on' : i < tour.step ? 'past' : ''} onClick={() => s.setStep(i)} aria-label={`${i + 1}`} />
          ))}
        </div>
        <button className="exit" onClick={s.exitTour}>✕ {tr(UI.exitTour, lang)}</button>
      </div>
    </div>
  )
}
