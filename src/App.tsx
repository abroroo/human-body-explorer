import { useEffect } from 'react'
import { fx } from './core/fx'
import { UI } from './core/i18n'
import { useApp } from './core/store'
import { hot } from './core/hot'
import { useModelProgress } from './core/model'
import { ORGAN_BY_ID } from './systems/registry'
import { TOUR_BY_ID } from './tours'
import { tr } from './core/types'
import { Scene } from './scene/Scene'
import { InfoPanel } from './ui/InfoPanel'
import { LabelOverlay } from './ui/LabelOverlay'
import { Sidebar } from './ui/Sidebar'
import { TourBar } from './ui/TourBar'
import { MicroOverlay } from './ui/MicroOverlay'

function Loader() {
  const { received, total, error } = useModelProgress()
  const ready = useApp((s) => s.ready)
  const lang = useApp((s) => s.lang)
  if (ready) return null
  // bytes received is the honest measure when the host compresses the file and sends no length
  const amount =
    total > 0 && received <= total ? `${Math.round((received / total) * 100)}%` : `${(received / 1e6).toFixed(1)} MB`
  return (
    <div className="loader">
      {error ? (
        <p className="load-error">
          {tr(UI.loadError, lang)}
          <small>{error}</small>
        </p>
      ) : (
        <>
          <div className="spinner" />
          <p>
            {tr(UI.loading, lang)} {amount}
          </p>
        </>
      )}
    </div>
  )
}

/** Deep links: ?tour=<id>&step=<n>&t=<seconds>&pause=1&organ=<id>&labels=0 */
function useDeepLink() {
  const ready = useApp((s) => s.ready)
  useEffect(() => {
    if (!ready) return
    const q = new URLSearchParams(window.location.search)
    const s = useApp.getState()
    // state saved before the hosted page was republished
    const h = hot.data
    if (h.lang === 'en' || h.lang === 'ru') s.setLang(h.lang)
    if (h.labels === false && s.labels) s.toggleLabels()
    if (h.systems && typeof h.systems === 'object') s.setSystems(h.systems)
    if (h.tour && TOUR_BY_ID[h.tour.id]) {
      s.startTour(h.tour.id)
      if (h.tour.step) s.setStep(Math.min(h.tour.step, TOUR_BY_ID[h.tour.id].steps.length - 1))
      if (h.tour.speed) s.setSpeed(h.tour.speed)
    } else if (h.selected && ORGAN_BY_ID[h.selected]) {
      s.select(h.selected)
      if (h.isolated === h.selected) s.isolate(h.selected)
    }
    if (q.get('labels') === '0') s.toggleLabels()
    const organ = q.get('organ')
    if (organ) s.select(organ)
    if (q.get('isolate')) s.isolate(q.get('isolate'))
    const tour = q.get('tour')
    if (tour) {
      s.startTour(tour)
      const step = parseInt(q.get('step') ?? '0', 10)
      if (step) s.setStep(step)
      if (q.get('speed')) s.setSpeed(parseFloat(q.get('speed')!))
      const t = parseFloat(q.get('t') ?? '0')
      if (t || q.get('pause')) {
        setTimeout(() => {
          fx.clock.t = t
          if (q.get('pause')) useApp.getState().setPlaying(false)
        }, 50)
      }
    }
  }, [ready])
}

const hasWebGL = (() => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
})()

export default function App() {
  const lang = useApp((s) => s.lang)
  const tourId = useApp((s) => s.tour.id)
  useDeepLink()
  if (!hasWebGL)
    return (
      <div className="loader">
        <p className="load-error">
          {tr(UI.noWebGL, lang)}
          <small>{tr(UI.noWebGLHint, lang)}</small>
        </p>
      </div>
    )
  return (
    <div className={`app ${tourId ? 'touring' : ''}`}>
      <Scene />
      <LabelOverlay />
      <MicroOverlay />
      <Sidebar />
      <InfoPanel />
      <TourBar />
      {!tourId && <div className="hint">{tr(UI.hint, lang)}</div>}
      <Loader />
    </div>
  )
}
