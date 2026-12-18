import { useCameraControl } from '../../core/camera'
import { useApp } from '../../core/store'
import { GATE_TOUR_ID } from '../../gate'
import { actions } from '../flow'
import { APP_UI, t } from '../i18n'
import { Icon } from './Icon'
import { Presence } from './Presence'

/**
 * A quiet way back to the guide's view, shown only while the camera is the user's ('free'). The
 * gate's camera is D's, so not there.
 */
export function FollowGuide() {
  const free = useCameraControl((s) => s.control === 'free')
  const gate = useApp((s) => s.tour.id === GATE_TOUR_ID)
  const lang = useApp((s) => s.lang)
  return (
    <Presence show={free && !gate}>
      <button className="app-guide" onClick={actions.followGuide}>
        <Icon name="guide" size={18} />
        <span>{t(APP_UI.followGuide, lang)}</span>
      </button>
    </Presence>
  )
}
