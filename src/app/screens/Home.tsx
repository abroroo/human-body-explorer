import { useApp } from '../../core/store'
import { useProfile } from '../../shared/profile'
import type { HomeCard } from '../../shared/types'
import { newDots, weekHeader, type NewDots, type WeekHeader } from '../derive'
import { actions } from '../flow'
import { APP_UI, t, TRIMESTER } from '../i18n'
import { regionsWithQuestions } from '../regions'
import { BodyTypeSwitch } from '../ui/BodyTypeSwitch'
import { Hotspots } from '../ui/Hotspots'
import { Icon, type IconName } from '../ui/Icon'
import { LabelsToggle } from '../ui/LabelsToggle'
import { Presence, stagger } from '../ui/Presence'
import { WeekScrubber } from '../ui/WeekScrubber'
import { BabyCard, BodyCard, PlateCard, SafetyCard } from './Cards'
import './home.css'

/**
 * Home: one living scene with three things to tap (the baby, your body, the plate), the week it
 * shows, and the quiet way to the red flags. Each tap opens one card over the scene; the scene
 * re-frames itself for it (presets.ts).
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
        baby={card.kind === 'none'}
        babyDot={dots.baby}
        regions={card.kind === 'body' ? regionsWithQuestions(false) : []}
        region={card.kind === 'body' ? card.region : null}
      />
      <HomeTop header={header} />
      <Presence show={card.kind === 'none'}>
        <HomeBottom dots={dots} />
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
        <div className="app-home-typerow">
          <BodyTypeSwitch />
        </div>
        <p className="app-wordmark app-wordmark--rest">{t(APP_UI.appName, lang)}</p>
        <div className="app-home-tools">
          <LabelsToggle />
          <button className="app-icon-btn" onClick={actions.openSettings} aria-label={t(APP_UI.settings, lang)}>
            <Icon name="settings" />
          </button>
        </div>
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
      <div className="app-home-typerow">
        <BodyTypeSwitch />
      </div>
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
            {header.kind === 'looking' ? (
              <button className="app-btn app-home-pill app-enter" onClick={actions.backToNow}>
                {t(APP_UI.backToNow, lang)}
              </button>
            ) : (
              // the week is the user's to give or change at any moment, never asked first
              <button className="app-btn app-home-pill app-enter" onClick={actions.openWeek}>
                {t(header.kind === 'own' ? APP_UI.changeWeek : APP_UI.setWeek, lang)}
              </button>
            )}
          </>
        )}
      </div>
      <div className="app-home-tools">
        <LabelsToggle />
        <button className="app-icon-btn" onClick={actions.openSettings} aria-label={t(APP_UI.settings, lang)}>
          <Icon name="settings" />
        </button>
      </div>
    </header>
  )
}

function HomeBottom({ dots }: { dots: NewDots }) {
  const lang = useApp((s) => s.lang)
  const items: { key: string; icon: IconName; label: string; dot: boolean; open: HomeCard }[] = [
    { key: 'baby', icon: 'baby', label: t(APP_UI.baby, lang), dot: dots.baby, open: { kind: 'baby' } },
    { key: 'body', icon: 'body', label: t(APP_UI.yourBody, lang), dot: dots.questions.length > 0, open: { kind: 'body', region: null } },
    { key: 'plate', icon: 'plate', label: t(APP_UI.plate, lang), dot: false, open: { kind: 'plate' } },
  ]
  return (
    <section className="app-home-bottom app-scrim-bottom" data-avoid="bottom">
      <div className="app-enter" aria-label={t(APP_UI.weekRuler, lang)} role="group">
        <WeekScrubber variant="compact" />
      </div>
      <nav className="app-dock">
        {items.map((it, i) => (
          <button key={it.key} className="app-dock-item app-enter" style={stagger(i + 1)} onClick={() => actions.openCard(it.open)}>
            <span className="app-dock-icon">
              <Icon name={it.icon} size={22} />
              {it.dot && <span className="app-dot app-dock-dot" role="img" aria-label={t(APP_UI.newDot, lang)} />}
            </span>
            <span className="app-dock-label">{it.label}</span>
          </button>
        ))}
      </nav>
      <button className="app-btn app-btn--quiet app-safety-link app-enter" style={stagger(items.length + 1)} onClick={() => actions.openCard({ kind: 'safety' })}>
        {t(APP_UI.somethingWrong, lang)}
      </button>
    </section>
  )
}
