import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useApp } from '../../core/store'
import { damp } from '../../design/motion'
import { APP_UI, t } from '../i18n'
import { Icon } from './Icon'
import './sheet.css'

/**
 * A card over the living scene, opened only when the user asks: a bottom sheet on phones, a side
 * panel on wide screens. On a phone it rests low so the body stays in view; a tap or an upward
 * swipe on its handle raises it, a swipe down lowers it again or closes it. The scene stays visible above it, and the camera keeps the subject in the free part
 * of the screen (`data-avoid`). Its title takes focus when it opens, for screen readers.
 */
export function Sheet({
  label,
  onClose,
  children,
  actions,
  className = '',
}: {
  label: string
  onClose: () => void
  children: ReactNode
  /** the card's primary action: always in view under the content, even when the sheet rests low */
  actions?: ReactNode
  className?: string
}) {
  const lang = useApp((s) => s.lang)
  const ref = useRef<HTMLElement>(null)
  const [tall, setTall] = useState(false)
  const drag = useSwipeDown(ref, () => (tall ? setTall(false) : onClose()), (up) => setTall(up ?? !tall))

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true })
  }, [])

  return (
    <section ref={ref} className={`app-sheet app-panel app-enter ${tall ? 'is-tall' : ''} ${className}`} role="dialog" aria-label={label} data-avoid="">
      <div className="app-sheet-head" {...drag}>
        <span className="app-sheet-grab" aria-hidden="true" />
        <button className="app-icon-btn app-sheet-close" onClick={onClose} onPointerDown={(e) => e.stopPropagation()} aria-label={t(APP_UI.close, lang)}>
          <Icon name="close" />
        </button>
      </div>
      <div className="app-sheet-body">{children}</div>
      {actions && <div className="app-sheet-actions">{actions}</div>}
    </section>
  )
}

/**
 * Swipe a sheet down to close it. The finger position and the settle animation are transient UI:
 * refs and inline styles only. A short or slow pull settles back with damp; a long or quick one
 * closes.
 */
function useSwipeDown(ref: React.RefObject<HTMLElement | null>, onClose: () => void, onRaise: (up?: boolean) => void) {
  const g = useRef({ id: -1, y0: 0, dy: 0, t0: 0, raf: 0, start: 0, raw: 0 })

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
      g.current = { ...g.current, id: e.pointerId, y0: e.clientY - g.current.dy, t0: performance.now(), start: e.clientY, raw: 0 }
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (e.pointerId !== g.current.id || !ref.current) return
      g.current.raw = e.clientY - g.current.start
      g.current.dy = Math.max(0, e.clientY - g.current.y0)
      ref.current.style.transform = `translateY(${g.current.dy}px)`
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (e.pointerId !== g.current.id) return
      g.current.id = -1
      const speed = g.current.dy / Math.max(1, performance.now() - g.current.t0)
      const raw = g.current.raw
      if (g.current.dy > 96 || (g.current.dy > 24 && speed > 0.6)) {
        g.current.dy = 0
        if (ref.current) ref.current.style.transform = ''
        onClose()
      } else {
        settle()
        if (raw < -24) onRaise(true)
        else if (Math.abs(raw) < 6) onRaise()
      }
    },
    onPointerCancel: () => {
      g.current.id = -1
      settle()
    },
  }
}
