import { useApp } from '../../core/store'
import { useProfile } from '../../shared/profile'
import type { HomeCard } from '../../shared/types'
import { newDots, weekHeader, type WeekHeader } from '../derive'
import { actions } from '../flow'
import { APP_UI, t, TRIMESTER } from '../i18n'
import { regionsWithQuestions } from '../regions'
import { Hotspots } from '../ui/Hotspots'
import { Icon } from '../ui/Icon'
import { Presence, stagger } from '../ui/Presence'
import { WeekScrubber } from '../ui/WeekScrubber'
import { BabyCard, BodyCard, PlateCard, SafetyCard } from './Cards'
import './home.css'

/**
 * Home: one living scene, and the body is the menu. Its three targets glow on the body itself (the
 * baby, your body, the plate); under it only the 40-week ruler and the quiet way to the red flags.
 * Each tap opens one card over the scene; the scene re-frames itself for it (presets.ts).
 */
export function Home({ card }: { card: HomeCard }) {
  const mode = useProfile((s) => s.mode)
  const dueDate = useProfile((s) => s.dueDate)
  const paused = useProfile((s) => s.paused)
  const seen = useProfile((s) => s.seen)
  const scrub = useApp((s) => s.scrubWeek)
  const today = useApp((s) => s.today)
  if (paused) return <PausedHome card={card} />
  const p = { mode, dueDate, paused, seen }
  const header = weekHeader(p, scrub, today)
  const dots = newDots(p, today)

  return (
    <div className="app-home">
      <Hotspots
        home={card.kind === 'none'}
        dots={{ baby: dots.baby, body: dots.questions.length > 0 }}
        regions={card.kind === 'body' ? regionsWithQuestions(false) : []}
        region={card.kind === 'body' ? card.region : null}
      />
      <HomeTop header={header} />
      <Presence show={card.kind === 'none'}>
        <HomeBottom />
      </Presence>
      <Presence show={card.kind === 'baby'}>
        <BabyCard />
      </Presence>
      <Presence show={card.kind === 'plate'}>
        <PlateCard />
      </Presence>
      <Presence show={card.kind === 'body'}>
        <BodyCard region={card.kind === 'body' ? card.region : null} dots={dots} />
      </Presence>
      <Presence show={card.kind === 'safety'}>
        <SafetyCard />
      </Presence>
    </div>
  )
}

/**
 * Week content paused ("pause or stop", for any reason, including a loss): the body at rest, no
 * week, no baby, no meals and no body questions (each of those shows the pregnancy). Still a calm,
 * complete screen: what is paused and what that means, the way back offered quietly, settings, and
 * the red flags, which never pause.
 */
function PausedHome({ card }: { card: HomeCard }) {
  const lang = useApp((s) => s.lang)
  const safety = card.kind === 'safety'
  return (
    <div className="app-home app-home--paused">
      <header className="app-top app-home-top app-scrim-top" data-avoid="top">
        <p className="app-wordmark app-wordmark--rest">{t(APP_UI.appName, lang)}</p>
        <button className="app-icon-btn" onClick={actions.openSettings} aria-label={t(APP_UI.settings, lang)}>
          <Icon name="settings" />
        </button>
      </header>
      <Presence show={!safety}>
        <section className="app-home-bottom app-scrim-bottom" data-avoid="bottom">
          <div className="app-paused app-panel app-enter">
            <h1 className="app-title">{t(APP_UI.paused, lang)}</h1>
            <p className="app-body app-muted">{t(APP_UI.pausedBody, lang)}</p>
            <button className="app-btn app-btn--wide" onClick={() => actions.setWeekContentPaused(false)}>
              {t(APP_UI.resume, lang)}
            </button>
          </div>
          <button className="app-btn app-btn--quiet app-safety-link app-enter" style={stagger(1)} onClick={() => actions.openCard({ kind: 'safety' })}>
            {t(APP_UI.somethingWrong, lang)}
          </button>
        </section>
      </Presence>
      <Presence show={safety}>
        <SafetyCard />
      </Presence>
    </div>
  )
}

function HomeTop({ header }: { header: WeekHeader }) {
  const lang = useApp((s) => s.lang)
  return (
    <header className="app-top app-home-top app-scrim-top" data-avoid="top">
      <div className="app-home-week">
        {header.kind !== 'paused' && (
          <>
            <p className="app-display app-home-n">{t(APP_UI.weekN, lang, { n: header.week })}</p>
            <p className="app-caption app-muted app-num">
              {header.kind === 'own'
                ? header.day > 0
                  ? `${t(APP_UI.dayOf, lang, { d: header.day })} · ${t(TRIMESTER[header.trimester], lang)}`
                  : t(TRIMESTER[header.trimester], lang)
                : header.kind === 'looking' && header.own !== null
                  ? t(APP_UI.youAreAt, lang, { n: header.own })
                  : header.kind === 'guest'
                    ? t(APP_UI.guest, lang)
                    : t(TRIMESTER[header.trimester], lang)}
            </p>
            {header.kind === 'looking' && (
              <button className="app-btn app-home-pill app-enter" onClick={actions.backToNow}>
                {t(APP_UI.backToNow, lang)}
              </button>
            )}
          </>
        )}
      </div>
      <button className="app-icon-btn" onClick={actions.openSettings} aria-label={t(APP_UI.settings, lang)}>
        <Icon name="settings" />
      </button>
    </header>
  )
}

/** Under the body: only the 40-week ruler and the quiet way to the red flags. The three targets are on the body. */
function HomeBottom() {
  const lang = useApp((s) => s.lang)
  return (
    <section className="app-home-bottom app-scrim-bottom" data-avoid="bottom">
      <div className="app-enter" aria-label={t(APP_UI.weekRuler, lang)} role="group">
        <WeekScrubber variant="compact" />
      </div>
      <button className="app-btn app-btn--quiet app-safety-link app-enter" style={stagger(1)} onClick={() => actions.openCard({ kind: 'safety' })}>
        {t(APP_UI.somethingWrong, lang)}
      </button>
    </section>
  )
}
