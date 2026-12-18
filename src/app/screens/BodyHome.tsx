import { useEffect, useRef, useState } from 'react'
import { UI } from '../../core/i18n'
import { useApp } from '../../core/store'
import { SYSTEM_IDS, type L10n, type SystemId } from '../../core/types'
import { ORGAN_BY_ID, SYSTEMS } from '../../systems/registry'
import { TOURS } from '../../tours'
import { actions } from '../flow'
import { APP_UI, t } from '../i18n'
import { BodyTypeSwitch } from '../ui/BodyTypeSwitch'
import { LangToggle } from '../ui/Common'
import { LabelsToggle } from '../ui/LabelsToggle'
import { Icon } from '../ui/Icon'
import { Presence } from '../ui/Presence'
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
      <Presence show={!!organ}>{organ && <OrganPick key={organ.id} id={organ.id} />}</Presence>
    </div>
  )
}

/** short system names that fit one chip in both languages */
const SYSTEM_SHORT: Record<SystemId, L10n> = {
  digestive: { en: 'Digestion', ru: 'Пищеварение' },
  helpers: { en: 'Liver & pancreas', ru: 'Печень, железы' },
  circulatory: { en: 'Heart & blood', ru: 'Сердце и кровь' },
  respiratory: { en: 'Breathing', ru: 'Дыхание' },
  urinary: { en: 'Kidneys', ru: 'Почки' },
}

/**
 * The ways in, as a compact sheet: at rest one row ("How the body works", how many tours), so the
 * body stays in view; pulled up (a tap or an upward swipe on the row) it lists the tours and the
 * systems to show. Turning the body puts it away again. Open or not is transient UI (local state).
 */
function Systems() {
  const lang = useApp((s) => s.lang)
  const shown = useApp((s) => s.systems)
  const [open, setOpen] = useState(false)
  const swipe = useRef({ id: -1, y: 0 })

  // turning the body puts the sheet away
  useEffect(() => {
    if (!open) return
    const canvas = document.querySelector('.app-shell canvas')
    const close = () => setOpen(false)
    canvas?.addEventListener('pointerdown', close)
    return () => canvas?.removeEventListener('pointerdown', close)
  }, [open])

  const all = SYSTEM_IDS.every((id) => shown[id])
  return (
    <section className="app-home-bottom app-scrim-bottom" data-avoid="bottom">
      <div className={`app-panel app-bodyhome-panel app-enter ${open ? 'is-open' : ''}`}>
        <button
          className="app-bodyhome-handle"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          onPointerDown={(e) => (swipe.current = { id: e.pointerId, y: e.clientY })}
          onPointerUp={(e) => {
            if (e.pointerId !== swipe.current.id) return
            const dy = e.clientY - swipe.current.y
            if (Math.abs(dy) > 24) {
              e.preventDefault()
              setOpen(dy < 0)
            }
          }}
        >
          <span className="app-sheet-grab" aria-hidden="true" />
          <span className="app-bodyhome-handle-text">
            <span className="app-body app-strong">{t(APP_UI.howTheBodyWorks, lang)}</span>
            <span className="app-caption app-muted">{t(APP_UI.toursCount, lang, { n: TOURS.length })}</span>
          </span>
          <span className={`app-bodyhome-chevron ${open ? 'is-open' : ''}`} aria-hidden="true">
            <Icon name="chevron" size={18} />
          </span>
        </button>
        {open && (
          <div className="app-bodyhome-more">
            <ul className="app-bodyhome-tours">
              {TOURS.map((tour) => (
                <li key={tour.id}>
                  <button className="app-bodyhome-tour" onClick={() => actions.playTour(tour.id)}>
                    <span className="app-bodyhome-tour-text">
                      <span className="app-body app-strong">{t(tour.title, lang)}</span>
                      <span className="app-caption app-muted">{t(tour.summary, lang)}</span>
                    </span>
                    <Icon name="play" size={16} />
                  </button>
                </li>
              ))}
            </ul>
            <p className="app-eyebrow">{t(UI.systems, lang)}</p>
            <div className="app-bodyhome-systems" role="group" aria-label={t(UI.systems, lang)}>
              {SYSTEM_IDS.map((id) => (
                <button
                  key={id}
                  className="app-bodyhome-system"
                  aria-pressed={shown[id]}
                  aria-label={t(SYSTEMS[id].name, lang)}
                  onClick={() => useApp.getState().toggleSystem(id)}
                  style={{ ['--sys' as string]: SYSTEMS[id].color }}
                >
                  <i aria-hidden="true" />
                  <span>{t(SYSTEM_SHORT[id], lang)}</span>
                </button>
              ))}
              <button className="app-bodyhome-system app-bodyhome-system--all" aria-pressed={all} onClick={() => useApp.getState().wholeBody()}>
                <span>{t(APP_UI.allSystems, lang)}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

/**
 * A tapped organ: the camera flies to it and its label names it; this slim bar only offers more.
 * The card opens when the user asks (local state), and closing it keeps the organ chosen.
 */
function OrganPick({ id }: { id: string }) {
  const lang = useApp((s) => s.lang)
  const [card, setCard] = useState(false)
  const organ = ORGAN_BY_ID[id]
  if (card) return <OrganCard id={id} onClose={() => setCard(false)} />
  return (
    <section className="app-home-bottom app-scrim-bottom" data-avoid="bottom">
      <div className="app-panel app-organ-pick app-enter">
        <p className="app-body app-strong app-organ-system" style={{ ['--sys' as string]: SYSTEMS[organ.system].color }}>
          <i aria-hidden="true" />
          <span>{t(organ.name, lang)}</span>
        </p>
        <button className="app-btn app-organ-about" onClick={() => setCard(true)}>
          <Icon name="info" size={18} />
          {t(APP_UI.aboutOrgan, lang)}
        </button>
        <button className="app-icon-btn app-organ-close" onClick={actions.closeOrgan} aria-label={t(APP_UI.close, lang)}>
          <Icon name="close" />
        </button>
      </div>
    </section>
  )
}

/** One organ: what it does, its size and timing (the explorer's organ info), and seeing it alone. */
function OrganCard({ id, onClose }: { id: string; onClose: () => void }) {
  const lang = useApp((s) => s.lang)
  const isolated = useApp((s) => s.isolated)
  const organ = ORGAN_BY_ID[id]
  const sys = SYSTEMS[organ.system]
  const alone = isolated === id
  return (
    <Sheet label={t(organ.name, lang)} onClose={onClose} className="app-organ">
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
