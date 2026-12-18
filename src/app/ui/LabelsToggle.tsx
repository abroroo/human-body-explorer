import { useApp } from '../../core/store'
import { feedback } from '../../feedback'
import { APP_UI, t } from '../i18n'
import { Icon } from './Icon'

/**
 * The one switch for the organ and part labels (`useApp.labels`, on by default): the word
 * "Labels", its icon and a small on/off switch, in the top right of every screen (home, and over a
 * playing tour). It is the user's alone: nothing else turns labels off. With labels off, a tapped
 * organ still shows its own label.
 */
export function LabelsToggle() {
  const lang = useApp((s) => s.lang)
  const on = useApp((s) => s.labels)
  return (
    <button
      className="app-labels-toggle"
      role="switch"
      aria-checked={on}
      onClick={() => {
        feedback('tap', 'tap')
        useApp.getState().toggleLabels()
      }}
    >
      <Icon name="labels" size={18} />
      <span>{t(APP_UI.labels, lang)}</span>
      <span className="app-labels-switch" aria-hidden="true" />
    </button>
  )
}
