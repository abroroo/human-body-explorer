import { useEffect, useRef, type ReactNode } from 'react'
import { useApp } from '../../core/store'
import { tr } from '../../core/types'
import { damp } from '../../design/motion'
import { APP_UI } from '../i18n'
import { Icon } from './Icon'
import './sheet.css'

/**
 * A card over the living scene: a bottom sheet on phones (swipe it down to close), a side panel on
 * wide screens. The scene stays visible above it, and the camera keeps the subject in the free part
 * of the screen (`data-avoid`). Its title takes focus when it opens, for screen readers.
 */
export function Sheet({ label, onClose, children, className = '' }: { label: string; onClose: () => void; children: ReactNode; className?: string }) {
  const lang = useApp((s) => s.lang)
  const ref = useRef<HTMLElement>(null)
  const drag = useSwipeDown(ref, onClose)

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true })
  }, [])

  return (
    <section ref={ref} className={`app-sheet app-panel app-enter ${className}`} role="dialog" aria-label={label} data-avoid="">
      <div className="app-sheet-head" {...drag}>
        <span className="app-sheet-grab" aria-hidden="true" />
        <button className="app-icon-btn app-sheet-close" onClick={onClose} onPointerDown={(e) => e.stopPropagation()} aria-label={tr(APP_UI.close, lang)}>
          <Icon name="close" />
        </button>
      </div>
      <div className="app-sheet-body">{children}</div>
    </section>
  )
}

/**
 * Swipe a sheet down to close it. The finger position and the settle animation are transient UI:
 * refs and inline styles only. A short or slow pull settles back with damp; a long or quick one
 * closes.
 */
function useSwipeDown(ref: React.RefObject<HTMLElement | null>, onClose: () => void) {
  const g = useRef({ id: -1, y0: 0, dy: 0, t0: 0, raf: 0 })

  useEffect(() => () => cancelAnimationFrame(g.current.raf), [])

  const settle = () => {
    let last = performance.now()
    const tick = (now: number) => {
      const el = ref.current
      if (!el) return
      g.current.dy = damp(g.current.dy, 0, 18, (now - last) / 1000)
      last = now
      el.style.transform = g.current.dy > 0.5 ? `translateY(${g.current.dy}px)` : ''
      if (g.current.dy > 0.5) g.current.raf = requestAnimationFrame(tick)
    }
    g.current.raf = requestAnimationFrame(tick)
  }

  return {
    onPointerDown: (e: React.PointerEvent) => {
      cancelAnimationFrame(g.current.raf)
      g.current = { ...g.current, id: e.pointerId, y0: e.clientY - g.current.dy, t0: performance.now() }
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (e.pointerId !== g.current.id || !ref.current) return
      g.current.dy = Math.max(0, e.clientY - g.current.y0)
      ref.current.style.transform = `translateY(${g.current.dy}px)`
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (e.pointerId !== g.current.id) return
      g.current.id = -1
      const speed = g.current.dy / Math.max(1, performance.now() - g.current.t0)
      if (g.current.dy > 96 || (g.current.dy > 24 && speed > 0.6)) onClose()
      else settle()
    },
    onPointerCancel: () => {
      g.current.id = -1
      settle()
    },
  }
}
