import { useId, useRef, useState } from 'react'
import { useApp } from '../../core/store'
import { tr } from '../../core/types'
import { useProfile } from '../../shared/profile'
import { userAge, useSceneWeek } from '../../shared/selectors'
import { dueDateFromWeek, isPlausibleDueDate, parseIsoDate } from '../../shared/week'
import { completedWeeks, dateLocale, dateOrder, formatDate, parseTypedDate } from '../derive'
import { actions } from '../flow'
import { APP_UI, DATE_PLACEHOLDER, fmt } from '../i18n'
import { OnboardingTop } from '../ui/Common'
import { stagger } from '../ui/Presence'
import { WeekScrubber } from '../ui/WeekScrubber'
import './onboarding.css'

const browserLocale = () => (typeof navigator !== 'undefined' ? navigator.language : undefined)

/**
 * First run, step 3: "Drag to where you are now". The drag scrubs the 40-week body live; the
 * release sets the due date. Once a week is set (dragged or typed: the due date exists), the screen
 * shows it and waits for "Continue", so a slip of the finger is fixed by dragging again rather than
 * by starting over. The typed date and "I'm not pregnant" are the two fallbacks.
 */
export function WeekScreen() {
  const lang = useApp((s) => s.lang)
  const today = useApp((s) => s.today)
  const scrub = useApp((s) => s.scrubWeek)
  const dueDate = useProfile((s) => s.dueDate)
  const week = useSceneWeek()
  const [typing, setTyping] = useState(false)

  const todayDate = parseIsoDate(today) ?? new Date()
  const age = scrub === null ? userAge(dueDate, today) : null
  const shownDue = scrub !== null ? dueDateFromWeek(scrub, todayDate) : dueDate
  const locale = dateLocale(lang, browserLocale())
  const chosen = age !== null

  return (
    <div className="app-onb">
      <OnboardingTop />
      <section className="app-onb-bottom app-scrim-bottom app-week" data-avoid="bottom">
        <h1 className="app-title app-enter">{tr(APP_UI.weekTitle, lang)}</h1>
        <div className="app-week-readout app-enter" style={stagger(1)} aria-live="polite">
          <p className="app-display">
            {age && age.day > 0 ? fmt(tr(APP_UI.weekNDay, lang), { n: age.weeks, d: age.day }) : fmt(tr(APP_UI.weekN, lang), { n: age ? age.weeks : completedWeeks(week) })}
          </p>
          <p className="app-body app-muted">
            {shownDue ? fmt(tr(APP_UI.dueAround, lang), { date: formatDate(shownDue, locale) }) : tr(APP_UI.weekCaption, lang)}
          </p>
        </div>
        <div className="app-enter" style={stagger(2)}>
          <WeekScrubber variant="hero" onRelease={actions.releaseWeek} />
        </div>

        {typing ? (
          <TypedDueDate onClose={() => setTyping(false)} locale={locale} />
        ) : (
          <div className="app-week-actions app-enter" style={stagger(3)}>
            {chosen && (
              <button className="app-btn app-btn--primary app-btn--wide" onClick={actions.finishOnboarding}>
                {tr(APP_UI.continue, lang)}
              </button>
            )}
            <div className="app-week-alt">
              <button className="app-btn app-btn--quiet" onClick={() => setTyping(true)}>
                {tr(APP_UI.typeInstead, lang)}
              </button>
              <button className="app-btn app-btn--quiet" onClick={actions.chooseGuest}>
                {tr(APP_UI.notPregnant, lang)}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

/**
 * The one typed field the product allows (no date picker): the date in the user's own order, read
 * back as a calendar date and a week before it is used. Calm messages, never red.
 */
function TypedDueDate({ onClose, locale }: { onClose: () => void; locale: string }) {
  const lang = useApp((s) => s.lang)
  const today = useApp((s) => s.today)
  const [text, setText] = useState('')
  const [tried, setTried] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const msgId = useId()
  const order = dateOrder(locale)
  const iso = parseTypedDate(text, order)
  const todayDate = parseIsoDate(today) ?? new Date()
  const plausible = iso !== null && isPlausibleDueDate(iso, todayDate)
  const age = iso && plausible ? userAge(iso, today) : null

  let message = ''
  if (iso && !plausible) message = tr(APP_UI.notPlausible, lang)
  else if (age) message = `${formatDate(iso!, locale)}. ${fmt(tr(APP_UI.typedPreview, lang), { n: Math.max(0, age.weeks) })}`
  else if (tried) message = tr(APP_UI.notADate, lang)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (iso && actions.typeDueDate(iso)) onClose()
    else input.current?.focus()
  }

  return (
    <form className="app-typed app-enter" onSubmit={submit}>
      <label className="app-caption app-muted" htmlFor={`${msgId}-in`}>
        {tr(APP_UI.dueDate, lang)}
      </label>
      <div className="app-typed-row">
        <input
          id={`${msgId}-in`}
          ref={input}
          className="app-typed-input app-num"
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="done"
          placeholder={tr(DATE_PLACEHOLDER[order], lang)}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-describedby={`${msgId}-msg`}
          aria-invalid={tried && !plausible}
          autoFocus
        />
        <button className="app-btn app-btn--primary" type="submit">
          {tr(APP_UI.useDate, lang)}
        </button>
      </div>
      <p id={`${msgId}-msg`} className="app-caption app-typed-msg" aria-live="polite">
        {message}
      </p>
      <button type="button" className="app-btn app-btn--quiet" onClick={onClose}>
        {tr(APP_UI.cancel, lang)}
      </button>
    </form>
  )
}
