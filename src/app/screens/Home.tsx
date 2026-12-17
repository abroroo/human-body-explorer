import { useApp } from '../../core/store'
import { tr } from '../../core/types'
import { useProfile } from '../../shared/profile'
import type { HomeCard } from '../../shared/types'
import { newDots, weekHeader, type NewDots, type WeekHeader } from '../derive'
import { actions } from '../flow'
import { APP_UI, fmt, TRIMESTER } from '../i18n'
import { regionsWithQuestions } from '../regions'
import { Hotspots } from '../ui/Hotspots'
import { Icon, type IconName } from '../ui/Icon'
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
  const p = { mode, dueDate, paused, seen }
  const header = weekHeader(p, scrub, today)
  const dots = newDots(p, today)

  return (
    <div className="app-home">
      <Hotspots
        baby={card.kind === 'none' && !paused}
        babyDot={dots.baby}
        regions={card.kind === 'body' ? regionsWithQuestions(paused) : []}
        region={card.kind === 'body' ? card.region : null}
      />
      <HomeTop header={header} />
      <Presence show={card.kind === 'none'}>
        <HomeBottom dots={dots} paused={paused} />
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

function HomeTop({ header }: { header: WeekHeader }) {
  const lang = useApp((s) => s.lang)
  return (
    <header className="app-top app-home-top app-scrim-top" data-avoid="top">
      <div className="app-home-week">
        {header.kind === 'paused' ? (
          <>
            <p className="app-title">{tr(APP_UI.paused, lang)}</p>
            <button className="app-btn app-home-pill" onClick={() => useProfile.getState().setPaused(false)}>
              {tr(APP_UI.resume, lang)}
            </button>
          </>
        ) : (
          <>
            <p className="app-display app-home-n">{fmt(tr(APP_UI.weekN, lang), { n: header.week })}</p>
            <p className="app-caption app-muted app-num">
              {header.kind === 'own'
                ? header.day > 0
                  ? `${fmt(tr(APP_UI.dayOf, lang), { d: header.day })} · ${tr(TRIMESTER[header.trimester], lang)}`
                  : tr(TRIMESTER[header.trimester], lang)
                : header.kind === 'looking' && header.own !== null
                  ? fmt(tr(APP_UI.youAreAt, lang), { n: header.own })
                  : header.kind === 'guest'
                    ? tr(APP_UI.guest, lang)
                    : tr(TRIMESTER[header.trimester], lang)}
            </p>
            {header.kind === 'looking' && (
              <button className="app-btn app-home-pill app-enter" onClick={actions.backToNow}>
                {tr(APP_UI.backToNow, lang)}
              </button>
            )}
          </>
        )}
      </div>
      <button className="app-icon-btn" onClick={actions.openSettings} aria-label={tr(APP_UI.settings, lang)}>
        <Icon name="settings" />
      </button>
    </header>
  )
}

function HomeBottom({ dots, paused }: { dots: NewDots; paused: boolean }) {
  const lang = useApp((s) => s.lang)
  const items: { key: string; icon: IconName; label: string; dot: boolean; open: HomeCard }[] = [
    ...(paused ? [] : [{ key: 'baby', icon: 'baby' as const, label: tr(APP_UI.baby, lang), dot: dots.baby, open: { kind: 'baby' } as const }]),
    { key: 'body', icon: 'body', label: tr(APP_UI.yourBody, lang), dot: dots.questions.length > 0, open: { kind: 'body', region: null } },
    ...(paused ? [] : [{ key: 'plate', icon: 'plate' as const, label: tr(APP_UI.plate, lang), dot: false, open: { kind: 'plate' } as const }]),
  ]
  return (
    <section className="app-home-bottom app-scrim-bottom" data-avoid="bottom">
      {!paused && (
        <div className="app-enter" aria-label={tr(APP_UI.weekRuler, lang)} role="group">
          <WeekScrubber variant="compact" />
        </div>
      )}
      <nav className="app-dock">
        {items.map((it, i) => (
          <button key={it.key} className="app-dock-item app-enter" style={stagger(i + 1)} onClick={() => actions.openCard(it.open)}>
            <span className="app-dock-icon">
              <Icon name={it.icon} size={22} />
              {it.dot && <span className="app-dot app-dock-dot" role="img" aria-label={tr(APP_UI.newDot, lang)} />}
            </span>
            <span className="app-dock-label">{it.label}</span>
          </button>
        ))}
      </nav>
      <button className="app-btn app-btn--quiet app-safety-link app-enter" style={stagger(items.length + 1)} onClick={() => actions.openCard({ kind: 'safety' })}>
        {tr(APP_UI.somethingWrong, lang)}
      </button>
    </section>
  )
}
