import { useApp } from '../../core/store'
import { actions, bodyType } from '../flow'
import { APP_UI, t } from '../i18n'

/**
 * The body type: the body explorer ("Body") or the pregnancy ("Pregnancy"). It is the flow itself
 * (flow.ts bodyType), so the switch only chooses where to go; nothing else records the choice.
 */
export function BodyTypeSwitch() {
  const lang = useApp((s) => s.lang)
  const type = useApp((s) => bodyType(s.flow))
  const items = [
    { id: 'body', label: t(APP_UI.typeBody, lang), go: actions.chooseBody },
    { id: 'pregnancy', label: t(APP_UI.typePregnancy, lang), go: actions.choosePregnancy },
  ] as const
  return (
    <div className="app-type" role="radiogroup" aria-label={t(APP_UI.bodyType, lang)}>
      {items.map((it) => (
        <button key={it.id} role="radio" aria-checked={type === it.id} className={type === it.id ? 'on' : ''} onClick={it.go}>
          {it.label}
        </button>
      ))}
    </div>
  )
}
