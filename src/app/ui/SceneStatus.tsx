import { useEffect, useRef, useState } from 'react'
import { onCameraJump } from '../../core/camera'
import { UI } from '../../core/i18n'
import { useApp } from '../../core/store'
import { tr } from '../../core/types'
import { useLoadStatus } from '../../shared/selectors'
import { APP_UI } from '../i18n'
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

/**
 * The scene's own states, over the canvas: a soft glow with honest progress while the body streams
 * in (the screens are already usable), a calm error with a way forward, and the no-WebGL message.
 */
export function SceneStatus() {
  const lang = useApp((s) => s.lang)
  const status = useLoadStatus()

  if (!hasWebGL)
    return (
      <div className="app-status app-status--error" role="alert">
        <p className="app-body">{tr(UI.noWebGL, lang)}</p>
        <p className="app-caption app-muted">{tr(UI.noWebGLHint, lang)}</p>
      </div>
    )

  if (status.kind === 'error') {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    return (
      <div className="app-status app-status--error app-panel" role="alert">
        <p className="app-body">{tr(offline ? APP_UI.offline : APP_UI.loadError, lang)}</p>
        <button className="app-btn app-btn--primary" onClick={() => window.location.reload()}>
          {tr(APP_UI.tryAgain, lang)}
        </button>
      </div>
    )
  }

  if (status.kind === 'ready') return null
  // bytes received is the honest measure when the host compresses the file and sends no length
  const amount =
    status.total > 0 && status.received <= status.total
      ? `${Math.round((status.received / status.total) * 100)} %`
      : `${(status.received / 1e6).toFixed(1)} MB`
  return (
    <div className="app-status app-status--loading" role="status">
      <span className="app-status-glow" aria-hidden="true" />
      <p className="app-caption app-muted">
        {tr(APP_UI.preparing, lang)} <span className="app-num">{amount}</span>
      </p>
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
