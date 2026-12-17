import { useEffect, useState } from 'react'
import { UI } from '../core/i18n'
import { useApp } from '../core/store'
import { SYSTEM_IDS, tr } from '../core/types'
import { SYSTEMS } from '../systems/registry'
import { TOURS } from '../tours'

export function Sidebar() {
  const lang = useApp((s) => s.lang)
  const systems = useApp((s) => s.systems)
  const labels = useApp((s) => s.labels)
  const tourId = useApp((s) => s.tour.id)
  const isolated = useApp((s) => s.isolated)
  const narrow = () => window.innerWidth < 640
  const [open, setOpen] = useState(() => !narrow())
  // on phones, get the panel out of the way when a tour starts
  useEffect(() => {
    if (tourId && narrow()) setOpen(false)
  }, [tourId])
  const [credits, setCredits] = useState(false)
  const s = useApp.getState()

  return (
    <>
    <button className={`side-toggle ${open ? '' : 'off'}`} onClick={() => setOpen(!open)} aria-label={tr(UI.menu, lang)} aria-expanded={open}>
      {open ? '‹' : '☰'}
    </button>
    <aside className={`sidebar ${open ? '' : 'collapsed'}`}>
      <header>
        <h1>{tr(UI.appTitle, lang)}</h1>
        <p>{tr(UI.appSubtitle, lang)}</p>
        <div className="row">
          <div className="seg" role="group" aria-label={tr(UI.language, lang)}>
            <button className={lang === 'en' ? 'on' : ''} onClick={() => s.setLang('en')}>EN</button>
            <button className={lang === 'ru' ? 'on' : ''} onClick={() => s.setLang('ru')}>RU</button>
          </div>
          <label className="switch">
            <input type="checkbox" checked={labels} onChange={s.toggleLabels} />
            <span />
            {tr(UI.labels, lang)}
          </label>
        </div>
      </header>

      <section>
        <h2>{tr(UI.systems, lang)}</h2>
        {SYSTEM_IDS.map((id) => {
          const sys = SYSTEMS[id]
          return (
            <label key={id} className={`system ${tourId ? 'disabled' : ''}`}>
              <input type="checkbox" checked={systems[id]} disabled={!!tourId} onChange={() => s.toggleSystem(id)} />
              <i style={{ background: sys.color }} />
              <span>
                <b>{tr(sys.name, lang)}</b>
                <small>{tr(sys.blurb, lang)}</small>
              </span>
            </label>
          )
        })}
        <button className="wide" onClick={() => (tourId ? s.exitTour() : s.wholeBody())} disabled={!isolated && !tourId && Object.values(systems).every(Boolean)}>
          ⟲ {tr(UI.wholeBody, lang)}
        </button>
      </section>

      <section>
        <h2>{tr(UI.tours, lang)}</h2>
        {TOURS.map((t, i) => (
          <button key={t.id} className={`tour ${tourId === t.id ? 'on' : ''}`} onClick={() => s.startTour(t.id)}>
            <span className="num">{i + 1}</span>
            <span>
              <b>{t.icon} {tr(t.title, lang)}</b>
              <small>{tr(t.summary, lang)}</small>
            </span>
          </button>
        ))}
      </section>

      <footer>
        <p>{tr(UI.disclaimer, lang)}</p>
        <button className="link" onClick={() => setCredits(true)}>{tr(UI.credits, lang)}</button>
      </footer>

      {credits && (
        <div className="modal" onClick={() => setCredits(false)}>
          <div className="card" onClick={(e) => e.stopPropagation()}>
            <h3>{tr(UI.credits, lang)}</h3>
            <p>{tr(UI.creditsText, lang)}</p>
            <p>
              <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/" target="_blank" rel="noreferrer">BodyParts3D</a> ·{' '}
              <a href="https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en" target="_blank" rel="noreferrer">CC BY-SA 2.1 JP</a>
            </p>
            <button onClick={() => setCredits(false)}>{tr(UI.close, lang)}</button>
          </div>
        </div>
      )}
    </aside>
    </>
  )
}
