import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { SAFETY, weekContent } from '../../content'
import { useApp } from '../../core/store'
import { useProfile } from '../../shared/profile'
import { useSceneWeek } from '../../shared/selectors'
import { FOOD_IDS, type BodyRegion, type WeekContent } from '../../shared/types'
import { keyWeekFor } from '../../shared/week'
import { TOURS } from '../../tours'
import { completedWeeks, gateOffered, realSize, visibleRedFlags, type NewDots } from '../derive'
import { actions, preloadGate, weekSeenKey } from '../flow'
import { APP_UI, REGION_NAME, t } from '../i18n'
import { isAboutBaby, questionsFor, regionsWithQuestions } from '../regions'
import { FoodButton } from '../ui/Common'
import { Icon } from '../ui/Icon'
import { stagger } from '../ui/Presence'
import { Sheet } from '../ui/Sheet'
import './cards.css'

// --- the baby -----------------------------------------------------------------------------------

/** What the baby is building this week, its real size, and the way into the placenta gate. */
export function BabyCard() {
  const lang = useApp((s) => s.lang)
  const mode = useProfile((s) => s.mode)
  const week = useSceneWeek()
  const key = keyWeekFor(week)
  const content = weekContent(week) as WeekContent | undefined

  // opening the card is what "seen" means for this week's dot
  useEffect(() => useProfile.getState().markSeen(weekSeenKey(key)), [key])
  // the gate is one tap away from here (from the week it is offered)
  const offered = gateOffered(week)
  useEffect(() => {
    if (offered) preloadGate()
  }, [offered])

  const eyebrow = t(mode === 'pregnant' ? APP_UI.babyEyebrow : APP_UI.babyEyebrowGuest, lang, { n: completedWeeks(week) })
  return (
    <Sheet
      label={eyebrow}
      onClose={actions.closeCard}
      actions={
        // the gate shows a mature villus: offered once the content says the placenta has taken
        // over; its button stays in view while the card rests low
        offered && (
          <button className="app-btn app-btn--wide" onClick={actions.openGate}>
            {t(APP_UI.whatCrosses, lang)}
            <Icon name="chevron" size={18} />
          </button>
        )
      }
    >
      <p className="app-eyebrow">{eyebrow}</p>
      {content && (
        <h2 className="app-lead app-baby-fact" tabIndex={-1} data-autofocus>
          {t(content.baby.text, lang)}
        </h2>
      )}
      {content && <BabySize size={content.size} />}
    </Sheet>
  )
}

/** Weight is optional in the content (unknown early on): never shown as 0 or as an empty slot. */
const knownWeight = (g: number | null | undefined) => (typeof g === 'number' && g > 0 ? g : null)

const formatCm = (cm: number, lang: 'en' | 'ru') =>
  new Intl.NumberFormat(lang === 'ru' ? 'ru-RU' : 'en-GB', { maximumFractionDigits: cm < 10 ? 1 : 0 }).format(cm)
const formatG = (g: number, lang: 'en' | 'ru') =>
  new Intl.NumberFormat(lang === 'ru' ? 'ru-RU' : 'en-GB', { maximumFractionDigits: 0 }).format(g)

/**
 * The baby at real size: a warm bar as long as the baby (CSS reference pixels), and once it is
 * longer than the card, side by side with an adult hand, both in true proportion.
 */
function BabySize({ size }: { size: WeekContent['size'] }) {
  const lang = useApp((s) => s.lang)
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setWidth(el.clientWidth)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // the line's end dots need a few pixels beyond its length
  const fit = realSize(size.lengthCm, Math.max(0, width - 12))
  if (!(size.lengthCm > 0)) return null
  const grams = knownWeight(size.weightG)
  const measure = t(size.measure === 'crownRump' ? APP_UI.headToBottom : APP_UI.headToHeel, lang)
  return (
    <figure className="app-size app-enter" style={stagger(1)}>
      <div ref={box} className="app-size-stage" aria-hidden="true">
        {fit?.kind === 'actual' && <BabyLength width={fit.px} />}
        {fit?.kind === 'hand' && (
          <>
            <BabyLength width={fit.babyPx} />
            <Hand width={fit.handPx} />
          </>
        )}
      </div>
      <figcaption>
        <span className="app-body app-num">
          {t(APP_UI.sizeCm, lang, { cm: formatCm(size.lengthCm, lang), measure })}
          {grams !== null && ` · ${t(APP_UI.sizeG, lang, { g: formatG(grams, lang) })}`}
        </span>
        {fit && <span className="app-caption app-muted">{t(fit.kind === 'actual' ? APP_UI.actualSize : APP_UI.nextToHand, lang)}</span>}
      </figcaption>
    </figure>
  )
}

/** An adult hand seen from above, fingers to the right; `width` is wrist to middle fingertip. */
function Hand({ width }: { width: number }) {
  return (
    <svg className="app-size-hand" viewBox="0 0 190 98" width={width} height={(width * 98) / 190}>
      <path d="M4 40C30 34 52 30 70 28C80 22 92 10 104 6C112 3 118 10 112 16C104 22 96 30 94 36L160 34A6.5 6.5 0 0 1 160 47L100 47L178 49A7 7 0 0 1 178 63L100 63L170 65A6.5 6.5 0 0 1 170 78L98 78L150 80A5.5 5.5 0 0 1 150 91L92 91C64 94 30 90 4 84Z" />
    </svg>
  )
}

/** The baby's length as a warm measured line, end to end: honest about what is shown (a length). */
function BabyLength({ width }: { width: number }) {
  return <span className="app-size-length" style={{ width }} />
}

// --- the plate ----------------------------------------------------------------------------------

/** Every food, each one tap from its journey to the baby. */
export function PlateCard() {
  const lang = useApp((s) => s.lang)
  const title = t(APP_UI.plateCardTitle, lang)
  return (
    <Sheet label={title} onClose={actions.closeCard}>
      <h2 className="app-title" tabIndex={-1} data-autofocus>
        {title}
      </h2>
      <div className="app-food-grid">
        {FOOD_IDS.map((id, i) => (
          <FoodButton key={id} id={id} index={i} onPick={actions.pickFood} className="app-food--grid" />
        ))}
      </div>
    </Sheet>
  )
}

// --- your body -----------------------------------------------------------------------------------

/**
 * "Where do you feel it?": the places of the body that have questions, then the questions of the
 * chosen place. A question about the baby shows its "when to call" line first, with the way to the
 * red flags: reduced movements must reach "contact your midwife now", never only a scene.
 */
export function BodyCard({ region, dots }: { region: BodyRegion | null; dots: NewDots }) {
  const lang = useApp((s) => s.lang)
  const paused = useProfile((s) => s.paused)
  const regions = regionsWithQuestions(paused)
  const questions = region ? questionsFor(region, paused) : []
  const title = region ? t(REGION_NAME[region], lang) : t(APP_UI.bodyTitle, lang)

  return (
    <Sheet label={title} onClose={actions.closeCard}>
      <h2 className="app-title" tabIndex={-1} data-autofocus key={`title-${region ?? 'none'}`}>
        {title}
      </h2>
      <div className="app-chips" role="group" aria-label={t(APP_UI.bodyTitle, lang)}>
        {regions.map((r) => (
          <button key={r} className={`app-chip ${r === region ? 'on' : ''}`} aria-pressed={r === region} onClick={() => actions.openCard({ kind: 'body', region: r })}>
            {t(REGION_NAME[r], lang)}
          </button>
        ))}
      </div>
      {!region && <p className="app-body app-muted">{t(APP_UI.bodyHint, lang)}</p>}
      {region && questions.length === 0 && <p className="app-body app-muted">{t(APP_UI.regionEmpty, lang)}</p>}
      {questions.length > 0 && (
        <ul className="app-questions" key={`questions-${region}`}>
          {questions.map((q, i) => (
            <li key={q.id} className="app-enter" style={stagger(i)}>
              {isAboutBaby(q) && q.whenToCall && (
                <div className="app-call">
                  <p className="app-eyebrow">{t(APP_UI.whenToCall, lang)}</p>
                  <p className="app-body">{t(q.whenToCall.text, lang)}</p>
                  <button className="app-btn app-btn--primary app-call-action" onClick={() => actions.openCard({ kind: 'safety' })}>
                    {t(APP_UI.somethingWrong, lang)}
                  </button>
                </div>
              )}
              <button className="app-question" onClick={() => actions.askQuestion(q.id)}>
                <span className="app-body">{t(q.ask, lang)}</span>
                {dots.questions.includes(q.id) && (
                  <span className="app-dot" role="img" aria-label={t(APP_UI.newDot, lang)} />
                )}
                <Icon name="chevron" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {/* a question about the baby already carries the way to the red flags, prominently */}
      {!questions.some((q) => isAboutBaby(q) && q.whenToCall) && (
        <button className="app-btn app-btn--quiet app-safety-link" onClick={() => actions.openCard({ kind: 'safety' })}>
          {t(APP_UI.somethingWrong, lang)}
        </button>
      )}
      {/* every system's tour, as in the body explorer: any of them, in any order */}
      {!region && (
        <>
          <p className="app-eyebrow">{t(APP_UI.howTheBodyWorks, lang)}</p>
          <ul className="app-questions">
            {TOURS.map((tour) => (
              <li key={tour.id}>
                <button className="app-question" onClick={() => actions.playTour(tour.id)}>
                  <span className="app-body">{t(tour.title, lang)}</span>
                  <Icon name="chevron" size={18} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  )
}

// --- red flags ----------------------------------------------------------------------------------

/**
 * Red flags: always "contact your midwife or doctor now", never a scene. The message and the signs,
 * nothing else on the card (one idea, within 40 words), calm and plain.
 */
export function SafetyCard() {
  const lang = useApp((s) => s.lang)
  const paused = useProfile((s) => s.paused)
  return (
    <Sheet label={t(APP_UI.safetyTitle, lang)} onClose={actions.closeCard} className="app-sheet--safety">
      <h2 className="app-title app-urgent" tabIndex={-1} data-autofocus>
        {t(SAFETY.urgentMessage, lang)}
      </h2>
      <ul className="app-flags">
        {visibleRedFlags(SAFETY.redFlags, paused).map((f) => (
          <li key={f.id} className="app-body">
            {t(f.label, lang)}
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
