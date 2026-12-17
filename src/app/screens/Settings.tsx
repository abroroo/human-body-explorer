import { useState } from 'react'
import { SAFETY } from '../../content'
import { UI } from '../../core/i18n'
import { useApp } from '../../core/store'
import { tr, type Lang } from '../../core/types'
import { feedback } from '../../feedback'
import { useProfile } from '../../shared/profile'
import type { SourceRef } from '../../shared/types'
import { actions } from '../flow'
import { APP_UI } from '../i18n'
import { currentStorage, exportProfile } from '../storage'
import { Toggle } from '../ui/Common'
import { Icon } from '../ui/Icon'
import { stagger } from '../ui/Presence'
import './settings.css'

const LANGS: { id: Lang; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'ru', name: 'Русский' },
]

async function downloadExport() {
  const blob = await exportProfile()
  if (!blob) return
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `inside-nine-${useApp.getState().today}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Unique sources by URL, in order. */
const uniqueSources = (list: SourceRef[]) => list.filter((s, i) => list.findIndex((x) => x.url === s.url) === i)

/**
 * Settings: language, pause or stop week content, sound and vibration, export, delete everything,
 * and about (disclaimer, sources, the BodyParts3D credit the licence requires). The delete
 * confirmation and the open "about" are transient UI of this screen.
 */
export function Settings() {
  const lang = useApp((s) => s.lang)
  const paused = useProfile((s) => s.paused)
  const sound = useProfile((s) => s.feedback)
  const [confirming, setConfirming] = useState(false)
  const persistent = currentStorage()?.persistent ?? true
  const sources = uniqueSources(SAFETY.sources)

  return (
    <div className="app-settings">
      <header className="app-top app-settings-top" data-avoid="top">
        <button className="app-icon-btn" onClick={actions.closeSettings} aria-label={tr(APP_UI.back, lang)}>
          <Icon name="back" />
        </button>
        <h1 className="app-title">{tr(APP_UI.settings, lang)}</h1>
        <span className="app-settings-spacer" />
      </header>

      <div className="app-settings-body">
        <section className="app-settings-group app-enter">
          <h2 className="app-eyebrow">{tr(APP_UI.language, lang)}</h2>
          <div className="app-seg" role="radiogroup" aria-label={tr(APP_UI.language, lang)}>
            {LANGS.map((l) => (
              <button
                key={l.id}
                role="radio"
                aria-checked={lang === l.id}
                lang={l.id}
                className={lang === l.id ? 'on' : ''}
                onClick={() => {
                  if (lang === l.id) return
                  feedback('tap', 'tap')
                  useApp.getState().setLang(l.id)
                }}
              >
                {l.name}
              </button>
            ))}
          </div>
        </section>

        <section className="app-settings-group app-enter" style={stagger(1)}>
          <h2 className="app-eyebrow">{tr(APP_UI.weekContent, lang)}</h2>
          <Toggle label={tr(APP_UI.pauseWeekContent, lang)} hint={tr(APP_UI.pauseHint, lang)} checked={paused} onChange={(on) => useProfile.getState().setPaused(on)} />
          <Toggle
            label={tr(APP_UI.soundAndVibration, lang)}
            checked={sound}
            onChange={(on) => {
              useProfile.getState().setFeedback(on)
              if (on) feedback('tap', 'tap')
            }}
          />
        </section>

        <section className="app-settings-group app-enter" style={stagger(2)}>
          <h2 className="app-eyebrow">{tr(APP_UI.yourData, lang)}</h2>
          <p className="app-body">{tr(APP_UI.privacy, lang)}</p>
          {!persistent && <p className="app-caption app-settings-note">{tr(APP_UI.notPersistent, lang)}</p>}
          <button className="app-btn app-btn--wide app-settings-row" onClick={() => void downloadExport()}>
            <Icon name="download" />
            {tr(APP_UI.exportData, lang)}
          </button>
          {confirming ? (
            <div className="app-confirm" role="alertdialog" aria-labelledby="app-confirm-text">
              <p id="app-confirm-text" className="app-body">
                {tr(APP_UI.deleteConfirm, lang)}
              </p>
              <div className="app-confirm-actions">
                <button className="app-btn" onClick={() => setConfirming(false)} autoFocus>
                  {tr(APP_UI.cancel, lang)}
                </button>
                <button className="app-btn app-btn--primary" onClick={() => void actions.deleteEverything()}>
                  {tr(APP_UI.deleteYes, lang)}
                </button>
              </div>
            </div>
          ) : (
            <button className="app-btn app-btn--wide app-settings-row" onClick={() => setConfirming(true)}>
              <Icon name="trash" />
              {tr(APP_UI.deleteEverything, lang)}
            </button>
          )}
        </section>

        <section className="app-settings-group app-enter" style={stagger(3)}>
          <details className="app-about">
            <summary>
              <span className="app-eyebrow">{tr(APP_UI.about, lang)}</span>
              <Icon name="chevron" size={18} />
            </summary>
            <p className="app-body">{tr(SAFETY.disclaimer, lang)}</p>
            <h3 className="app-eyebrow">{tr(APP_UI.sources, lang)}</h3>
            {sources.length ? (
              <ul className="app-sources">
                {sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noreferrer noopener">
                      <span className="app-source-org">{s.org}</span> {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="app-caption app-muted">{tr(APP_UI.noSources, lang)}</p>
            )}
            <h3 className="app-eyebrow">{tr(APP_UI.model, lang)}</h3>
            <p className="app-caption app-muted">{tr(UI.creditsText, lang)}</p>
          </details>
        </section>
      </div>
    </div>
  )
}
