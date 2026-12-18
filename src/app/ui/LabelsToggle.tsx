import { useApp } from '../../core/store'
import { feedback } from '../../feedback'
import { APP_UI, t } from '../i18n'
import { Icon } from './Icon'

/**
 * The one switch for the organ and part labels (`useApp.labels`, on by default). It is the user's
 * alone: nothing else in the shell turns labels off.
 */
export function LabelsToggle() {
  const lang = useApp((s) => s.lang)
  const on = useApp((s) => s.labels)
  return (
    <button
      className={`app-icon-btn app-labels-toggle ${on ? 'on' : ''}`}
      aria-pressed={on}
      aria-label={t(APP_UI.labels, lang)}
      title={t(APP_UI.labels, lang)}
      onClick={() => {
        feedback('tap', 'tap')
        useApp.getState().toggleLabels()
      }}
    >
      <Icon name="labels" />
    </button>
  )
}
