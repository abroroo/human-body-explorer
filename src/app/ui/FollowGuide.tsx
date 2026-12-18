import { useEffect, useRef } from 'react'
import { useCameraControl } from '../../core/camera'
import { labelLayout } from '../../core/labels'
import { useApp } from '../../core/store'
import { GATE_TOUR_ID } from '../../gate'
import { actions } from '../flow'
import { APP_UI, t } from '../i18n'
import { Icon } from './Icon'
import { Presence } from './Presence'

/**
 * A quiet way back to the guide's view, shown only while the camera is the user's ('free'), just
 * under whatever covers the top of the screen. The gate's camera is D's, so not there.
 */
export function FollowGuide() {
  const free = useCameraControl((s) => s.control === 'free')
  const gate = useApp((s) => s.tour.id === GATE_TOUR_ID)
  const lang = useApp((s) => s.lang)
  const ref = useRef<HTMLButtonElement>(null)
  const show = free && !gate

  // the top panels differ per screen (one row or two): sit below them, as measured for the labels
  useEffect(() => {
    if (!show) return
    let raf = 0
    let last = ''
    const tick = () => {
      // below the top panels, and left of a side sheet (a card on a desktop)
      const top = Math.round(labelLayout.margins.top)
      const right = Math.round(labelLayout.margins.right)
      const key = `${top},${right}`
      if (ref.current && key !== last) {
        last = key
        ref.current.style.top = `${top + 8}px`
        ref.current.style.right = `${right}px`
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [show])

  return (
    <Presence show={show}>
      <button ref={ref} className="app-guide" data-keepout="" onClick={actions.followGuide}>
        <Icon name="guide" size={18} />
        <span>{t(APP_UI.followGuide, lang)}</span>
      </button>
    </Presence>
  )
}
