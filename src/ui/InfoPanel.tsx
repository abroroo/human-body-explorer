import { UI } from '../core/i18n'
import { useApp } from '../core/store'
import { tr } from '../core/types'
import { ORGAN_BY_ID, SYSTEMS } from '../systems/registry'

export function InfoPanel() {
  const lang = useApp((s) => s.lang)
  const selected = useApp((s) => s.selected)
  const isolated = useApp((s) => s.isolated)
  const tourId = useApp((s) => s.tour.id)
  const organ = selected ? ORGAN_BY_ID[selected] : null
  if (!organ) return null
  const s = useApp.getState()
  const other = lang === 'en' ? 'ru' : 'en'
  return (
    <aside className="info-panel" key={organ.id}>
      <button className="x" onClick={() => s.select(null)} aria-label={tr(UI.close, lang)}>×</button>
      <div className="sys" style={{ color: SYSTEMS[organ.system].color }}>
        <i style={{ background: SYSTEMS[organ.system].color }} /> {tr(SYSTEMS[organ.system].name, lang)}
      </div>
      <h2>{organ.name[lang]}</h2>
      <div className="alt">{organ.name[other]}</div>
      <h4>{tr(UI.whatItDoes, lang)}</h4>
      <p>{tr(organ.func, lang)}</p>
      <dl>
        <dt>{tr(UI.size, lang)}</dt>
        <dd>{tr(organ.size, lang)}</dd>
        {organ.time && (
          <>
            <dt>{tr(organ.system === 'digestive' ? UI.foodTime : UI.timing, lang)}</dt>
            <dd>{tr(organ.time, lang)}</dd>
          </>
        )}
      </dl>
      {!tourId && (
        <div className="actions">
          {isolated === organ.id ? (
            <button onClick={() => s.isolate(null)}>⟲ {tr(UI.wholeBody, lang)}</button>
          ) : (
            <button onClick={() => s.isolate(organ.id)}>◎ {tr(UI.isolate, lang)}</button>
          )}
          {isolated && isolated !== organ.id && <button onClick={() => s.wholeBody()}>⟲ {tr(UI.wholeBody, lang)}</button>}
        </div>
      )}
    </aside>
  )
}
