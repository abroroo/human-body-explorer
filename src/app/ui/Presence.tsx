import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { exitDuration } from '../../design/motion'
import { STAGGER, STAGGER_MAX } from '../../design/tokens'

/** Leaving takes EXIT_RATIO of arriving (craft bar, Motion): the same value as --dur-base-exit. */
export const EXIT_MS = Math.round(exitDuration('base') * 1000)

/** Inline delay for the i-th item of a sequence: STAGGER apart, never more than STAGGER_MAX in all. */
export const stagger = (i: number): CSSProperties => ({ animationDelay: `${Math.min(i * STAGGER, STAGGER_MAX).toFixed(3)}s` })

/**
 * Keeps its children on screen for their exit animation after `show` turns false, showing what they
 * last were (the flow has already moved on). The open/closing phase is transient UI of this
 * component only.
 */
export function Presence({ show, children, exitMs = EXIT_MS }: { show: boolean; children: ReactNode; exitMs?: number }) {
  const [mounted, setMounted] = useState(show)
  const last = useRef<ReactNode>(children)
  if (show) last.current = children

  useEffect(() => {
    if (show) {
      setMounted(true)
      return
    }
    const t = setTimeout(() => setMounted(false), exitMs)
    return () => clearTimeout(t)
  }, [show, exitMs])

  if (!show && !mounted) return null
  return (
    <div className="app-presence" data-state={show ? 'open' : 'closing'} inert={!show}>
      {show ? children : last.current}
    </div>
  )
}
