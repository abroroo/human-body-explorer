import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { SAFETY, weekContent } from '../../content'
import { useApp } from '../../core/store'
import { useProfile } from '../../shared/profile'
import { useSceneWeek } from '../../shared/selectors'
import { FOOD_IDS, type BodyRegion, type WeekContent } from '../../shared/types'
import { keyWeekFor } from '../../shared/week'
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
    <Sheet label={eyebrow} onClose={actions.closeCard}>
      <p className="app-eyebrow">{eyebrow}</p>
      {content && (
        <h2 className="app-lead app-baby-fact" tabIndex={-1} data-autofocus>
          {t(content.baby.text, lang)}
        </h2>
      )}
      {content && <BabySize size={content.size} />}
      {/* the gate shows a mature villus: offered once the content says the placenta has taken over */}
      {gateOffered(week) && (
        <button className="app-btn app-btn--wide app-enter" style={stagger(2)} onClick={actions.openGate}>
          {t(APP_UI.whatCrosses, lang)}
          <Icon name="chevron" size={18} />
        </button>
      )}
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

  const fit = realSize(size.lengthCm, Math.max(0, width - 2))
  if (!(size.lengthCm > 0)) return null
  const grams = knownWeight(size.weightG)
  const length = t(APP_UI.sizeCm, lang, { cm: formatCm(size.lengthCm, lang) })
  const what = t(size.measure === 'crownRump' ? APP_UI.headToBottom : APP_UI.headToHeel, lang)
  return (
    <figure className="app-size app-enter" style={stagger(1)}>
      <div ref={box} className="app-size-stage">
        {fit && <Measure width={fit.kind === 'actual' ? fit.px : fit.babyPx} label={length} />}
        {fit?.kind === 'hand' && <Hand width={fit.handPx} />}
      </div>
      <figcaption>
        <span className="app-body app-num">
          {what}
          {grams !== null && ` · ${t(APP_UI.sizeG, lang, { g: formatG(grams, lang) })}`}
        </span>
        {fit && <span className="app-caption app-muted">{t(fit.kind === 'actual' ? APP_UI.actualSize : APP_UI.nextToHand, lang)}</span>}
      </figcaption>
    </figure>
  )
}

/**
 * The baby's length as a measurement: a dimension line with its end marks and the length above it,
 * in the baby's warm light. Drawn at real size while it fits (CSS reference pixels).
 */
function Measure({ width, label }: { width: number; label: string }) {
  const w = Math.max(12, width)
  return (
    // a short line carries its label from its start, a long one in its middle
    <div className={`app-measure ${w < 110 ? 'is-short' : ''}`} style={{ width: w }}>
      <span className="app-measure-label app-num">{label}</span>
      <svg width={w} height="14" viewBox={`0 0 ${w} 14`} aria-hidden="true">
        <path d={`M1 1v12M${w - 1} 1v12M1 7H${w - 1}`} />
        <path d={`M1 7l5-3.5M1 7l5 3.5M${w - 1} 7l-5-3.5M${w - 1} 7l-5 3.5`} />
      </svg>
    </div>
  )
}

/**
 * An adult hand (wrist to the tip of the middle finger, 18.5 cm), drawn as a single line in the
 * baby's warm light, palm toward us, fingers to the right; `width` is its length on screen.
 */
function Hand({ width }: { width: number }) {
  return (
    <svg className="app-size-hand" viewBox="0 0 190 100" width={width} height={(width * 100) / 190} aria-hidden="true">
      <path d="M2 38C20 34 38 31 54 30C63 22 73 12 84 6.5C90 3.5 96.5 6.5 94.5 12.5C91 20 85 27 82.5 33C96 32.5 110 33 120 33L151 32.2C160 32 160.5 44.2 151.5 44.4L126.5 45.2C124.3 45.4 124.2 47.6 126.4 47.7L176 48.6C185.3 48.8 185.3 61.6 176 61.8L126.5 62.5C124.3 62.6 124.2 64.8 126.4 64.9L166 65.6C175 65.8 175 77.8 166 78L124.5 78.6C122.3 78.7 122.2 80.9 124.4 81L142 81.4C150.5 81.6 150.5 92.4 142 92.6L118 92.8C88 95.5 42 94 2 84" />
      <path d="M58 66c10-3 22-3 34 1" opacity="0.45" />
      <path d="M50 50c14-6 30-7 44-3" opacity="0.35" />
    </svg>
  )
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
