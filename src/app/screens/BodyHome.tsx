import { UI } from '../../core/i18n'
import { useApp } from '../../core/store'
import { SYSTEM_IDS } from '../../core/types'
import { ORGAN_BY_ID, SYSTEMS } from '../../systems/registry'
import { TOURS } from '../../tours'
import { actions } from '../flow'
import { APP_UI, t } from '../i18n'
import { BodyTypeSwitch } from '../ui/BodyTypeSwitch'
import { LangToggle } from '../ui/Common'
import { LabelsToggle } from '../ui/LabelsToggle'
import { Presence, stagger } from '../ui/Presence'
import { Sheet } from '../ui/Sheet'
import './body.css'

/**
 * The body explorer, the home for everyone: a general human body (never pregnant) to turn and tap.
 * The systems are the way in: show or hide each one, or watch how it works (the explorer's tours,
 * played by the same bar as every journey). A tap on an organ flies to it and opens its card.
 */
export function BodyHome() {
  const selected = useApp((s) => s.selected)
  const organ = selected ? ORGAN_BY_ID[selected] : null
  return (
    <div className="app-home app-bodyhome">
      <header className="app-top app-scrim-top" data-avoid="top">
        <BodyTypeSwitch />
        <div className="app-home-tools">
          <LabelsToggle />
          <LangToggle />
        </div>
      </header>
      <Presence show={!organ}>
        <Systems />
      </Presence>
      <Presence show={!!organ}>{organ && <OrganCard key={organ.id} id={organ.id} />}</Presence>
    </div>
  )
}

function Systems() {
  const lang = useApp((s) => s.lang)
  const shown = useApp((s) => s.systems)
  return (
    <section className="app-home-bottom app-scrim-bottom" data-avoid="bottom">
      <div className="app-panel app-bodyhome-panel app-enter">
        <p className="app-eyebrow">{t(APP_UI.howItWorks, lang)}</p>
        <ul className="app-bodyhome-tours">
          {TOURS.map((tour, i) => (
            <li key={tour.id}>
              <button className="app-bodyhome-tour app-enter" style={stagger(i + 1)} onClick={() => actions.playTour(tour.id)}>
                <b>{t(tour.title, lang)}</b>
                <span className="app-caption app-muted">{t(tour.summary, lang)}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="app-bodyhome-systems" role="group" aria-label={t(UI.systems, lang)}>
          {SYSTEM_IDS.map((id) => (
            <button
              key={id}
              className="app-bodyhome-system"
              aria-pressed={shown[id]}
              onClick={() => useApp.getState().toggleSystem(id)}
              style={{ ['--sys' as string]: SYSTEMS[id].color }}
            >
              <i aria-hidden="true" />
              {t(SYSTEMS[id].name, lang)}
            </button>
          ))}
        </div>
        <p className="app-caption app-muted">{t(APP_UI.tapAnOrgan, lang)}</p>
      </div>
    </section>
  )
}

/** One organ: what it does, its size and timing (the explorer's organ info), and seeing it alone. */
function OrganCard({ id }: { id: string }) {
  const lang = useApp((s) => s.lang)
  const isolated = useApp((s) => s.isolated)
  const organ = ORGAN_BY_ID[id]
  const sys = SYSTEMS[organ.system]
  const alone = isolated === id
  return (
    <Sheet label={t(organ.name, lang)} onClose={actions.closeOrgan} className="app-organ">
      <p className="app-eyebrow app-organ-system" style={{ ['--sys' as string]: sys.color }}>
        <i aria-hidden="true" />
        {t(sys.name, lang)}
      </p>
      <h2 className="app-title">{t(organ.name, lang)}</h2>
      <p className="app-body">{t(organ.func, lang)}</p>
      <dl className="app-organ-facts">
        <dt className="app-caption app-muted">{t(UI.size, lang)}</dt>
        <dd className="app-body">{t(organ.size, lang)}</dd>
        {organ.time && (
          <>
            <dt className="app-caption app-muted">{t(organ.system === 'digestive' ? UI.foodTime : UI.timing, lang)}</dt>
            <dd className="app-body">{t(organ.time, lang)}</dd>
          </>
        )}
      </dl>
      <button className="app-btn app-btn--wide" onClick={() => useApp.getState().isolate(alone ? null : id)}>
        {t(alone ? UI.wholeBody : APP_UI.showAlone, lang)}
      </button>
    </Sheet>
  )
}
