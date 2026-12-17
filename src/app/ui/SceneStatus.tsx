import { useEffect, useRef, useState } from 'react'
import { onCameraJump } from '../../core/camera'
import { UI } from '../../core/i18n'
import { useApp } from '../../core/store'
import { useLoadStatus } from '../../shared/selectors'
import { COLOR, DURATION } from '../../design/tokens'
import { APP_UI, t } from '../i18n'
import { Presence } from './Presence'
import { silhouetteSvg } from './silhouette'
import './status.css'

/** Whether this browser can draw the scene at all (checked once). */
export const hasWebGL = (() => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
})()

/** The silhouette gives way to the real body slowly, a scene fade. */
const EXIT_SLOW_MS = Math.round(DURATION.gentle * 1000)

/**
 * The scene's own states, over the canvas: the silhouette with a quiet progress line while the body
 * streams in (the screens are already usable), a calm error with a way forward, and the no-WebGL
 * message.
 */
export function SceneStatus() {
  const lang = useApp((s) => s.lang)
  const status = useLoadStatus()

  if (!hasWebGL)
    return (
      <div className="app-status app-status--error" role="alert">
        <p className="app-body">{t(UI.noWebGL, lang)}</p>
        <p className="app-caption app-muted">{t(UI.noWebGLHint, lang)}</p>
      </div>
    )

  if (status.kind === 'error') {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    return (
      <div className="app-status app-status--error app-panel" role="alert">
        <p className="app-body">{t(offline ? APP_UI.offline : APP_UI.loadError, lang)}</p>
        <button className="app-btn app-btn--primary" onClick={() => window.location.reload()}>
          {t(APP_UI.tryAgain, lang)}
        </button>
      </div>
    )
  }

  return (
    <Presence show={status.kind === 'loading'} exitMs={EXIT_SLOW_MS}>
      <FirstPaint received={status.kind === 'loading' ? status.received : 0} total={status.kind === 'loading' ? status.total : 0} label={t(APP_UI.preparing, lang)} />
    </Presence>
  )
}

const SILHOUETTE = silhouetteSvg({ key: COLOR.keyLight, rim: COLOR.rimLight, bg: COLOR.bg }, 'sp')

/**
 * While the body streams in: the softly lit silhouette of the first paint (index.html draws the
 * same before any script runs) and a quiet progress line under it, filling when the size is known,
 * drifting when it is not. The screens are usable meanwhile.
 */
function FirstPaint({ received, total, label }: { received: number; total: number; label: string }) {
  const known = total > 0 && received <= total
  const pct = known ? Math.round((received / total) * 100) : undefined
  return (
    <div className="app-first-paint">
      <div className="app-first-body" dangerouslySetInnerHTML={{ __html: SILHOUETTE }} />
      <div
        className={`app-first-line ${known ? '' : 'is-drifting'}`}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <span style={known ? { transform: `scaleX(${(received / total).toFixed(3)})` } : undefined} />
      </div>
    </div>
  )
}

/** Reduced motion: camera jumps are covered by a 200 ms dip from the background. */
export function CameraDip() {
  const [run, setRun] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => onCameraJump(() => setRun((r) => r + 1)), [])
  return <div ref={ref} className="app-dip" data-run={run === 0 ? '0' : run % 2 ? '1' : '2'} aria-hidden="true" />
}
