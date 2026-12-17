/**
 * The design showcase: every colour, type step, space, radius, elevation, curve, duration, cue and
 * haptic pattern, live, in English and Russian. A development tool for reviews (craft bar,
 * docs/BUILD_PLAN.md section 6). The shell mounts it at `?design=1` in development builds only;
 * `docs/design-specimen.html` mounts it on its own. No props; lazy-loadable (default export).
 *
 * State here is transient UI only: the specimen language, the quality preview, replay counters,
 * the drag of the detent demo and the offline measurements.
 */
import { useEffect, useMemo, useReducer, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { useApp } from '../core/store'
import { tr, type L10n, type Lang } from '../core/types'
import { audioRunning, feedback, haptic, HAPTIC_PATTERNS, hapticsSupported, playCue, unlockAudio } from '../feedback'
import { CUES } from '../feedback/cues'
import { measureCue, type CueMeasure } from '../feedback/measure'
import { useProfile } from '../shared/profile'
import { CUE_IDS, HAPTIC_IDS, KEY_WEEKS, type CueId } from '../shared/types'
import { WEEK_MAX, WEEK_MIN } from '../shared/week'
import { AA_TEXT, contrastRatio } from './contrast'
import { applyDesignTokens } from './css'
import { detentRest, detentTicker, detentWeek } from './detents'
import { damp, ease, exitDuration, staggerDelay, usePrefersReducedMotion } from './motion'
import './Showcase.css'
import { typeset } from './typeset'
import {
  COLOR,
  DAMPING,
  DURATION,
  EASE,
  ELEVATION,
  RADIUS,
  SPACE,
  TEXT_COLORS,
  TOUCH_MIN,
  TYPE,
  TYPE_STEPS,
  type ColorName,
  type DurationName,
  type EaseName,
  type TypeStep,
} from './tokens'

const S = {
  subtitle: {
    en: 'Colour, type, motion, sound and touch: the values every screen is built from.',
    ru: 'Цвет, шрифт, движение, звук и вибрация: значения, из которых собран каждый экран.',
  },
  colour: { en: 'Colour', ru: 'Цвет' },
  colourNote: {
    en: 'Text colours pass WCAG AA on every surface, even on a panel over pure white.',
    ru: 'Цвета текста проходят WCAG AA на любой поверхности, даже на панели поверх белого.',
  },
  surfaces: { en: 'Surfaces', ru: 'Поверхности' },
  lines: { en: 'Lines and fills', ru: 'Линии и заливки' },
  textGroup: { en: 'Text', ru: 'Текст' },
  meaning: { en: 'Accents and meaning', ru: 'Акценты и смысл' },
  scene: { en: 'Scene light and blood', ru: 'Свет сцены и кровь' },
  onBg: { en: 'on bg', ru: 'на фоне' },
  onAccent: { en: 'on accent', ru: 'на акценте' },
  onPanel: { en: 'on panel', ru: 'на панели' },
  type: { en: 'Type', ru: 'Шрифт' },
  longest: { en: 'longest words', ru: 'самые длинные слова' },
  typeNote: {
    en: 'System fonts only, nothing downloaded. Every face in the stack has Cyrillic.',
    ru: 'Только системные шрифты, ничего не загружается. У каждого шрифта есть кириллица.',
  },
  onScene: { en: 'A caption on the panel, over the brightest scene', ru: 'Подпись на панели поверх самой яркой сцены' },
  shape: { en: 'Space, shape, depth', ru: 'Отступы, форма, глубина' },
  touch: { en: 'Smallest touch target', ru: 'Минимальная зона касания' },
  motion: { en: 'Motion', ru: 'Движение' },
  motionNote: {
    en: 'Every curve starts gently, never overshoots and lands softly. Things leave faster than they came.',
    ru: 'Каждая кривая трогается мягко, не проскакивает цель и плавно останавливается. Исчезает всё быстрее, чем появляется.',
  },
  reducedOn: {
    en: 'Reduced motion is on: travel is replaced by fades.',
    ru: 'Включено «Уменьшение движения»: вместо перемещений — плавное появление и исчезание.',
  },
  play: { en: 'Play', ru: 'Запустить' },
  durations: { en: 'Durations (enter / exit)', ru: 'Длительности (вход / выход)' },
  stagger: { en: 'Stagger', ru: 'Очерёдность' },
  enterExit: { en: 'Enter and exit', ru: 'Вход и выход' },
  card: { en: 'A card arrives with enter and leaves with exit, in 70 % of the time.', ru: 'Карточка появляется по кривой enter и исчезает по exit — за 70 % того же времени.' },
  show: { en: 'Show', ru: 'Показать' },
  hide: { en: 'Hide', ru: 'Скрыть' },
  detents: { en: 'Week drag with soft detents', ru: 'Выбор недели с мягкими упорами' },
  detentNote: {
    en: 'Drag across the track. Key weeks hold the finger a little and tick once.',
    ru: 'Проведите по шкале. Ключевые недели слегка придерживают палец и щёлкают один раз.',
  },
  week: { en: 'Week {n}', ru: '{n}-я неделя' },
  sound: { en: 'Sound', ru: 'Звук' },
  soundNote: {
    en: 'One tonal family (F major pentatonic), soft attacks, all under 400 ms. Peaks measured offline through the master bus; “phone” is a rough small-speaker estimate.',
    ru: 'Одна тональность (фа-мажорная пентатоника), мягкие атаки, всё короче 400 мс. Пики измерены офлайн через мастер-шину; «телефон» — грубая оценка для маленького динамика.',
  },
  phone: { en: 'phone', ru: 'телефон' },
  journey: { en: 'A journey: nine stops and the end', ru: 'Путь: девять остановок и финал' },
  haptics: { en: 'Haptics', ru: 'Вибрация' },
  hapticsNote: {
    en: 'Short ticks only, never more than two. Drawn to scale over 150 ms.',
    ru: 'Только короткие импульсы, не больше двух. Шкала — 150 мс.',
  },
  noVibration: {
    en: 'This browser has no vibration (iOS Safari is one): the buttons are a quiet no-op here, by design.',
    ru: 'В этом браузере нет вибрации (например, iOS Safari): кнопки здесь ничего не делают, так задумано.',
  },
  statusMotion: { en: 'Reduced motion', ru: 'Уменьшение движения' },
  statusSound: { en: 'Sound', ru: 'Звук' },
  statusFeedback: { en: 'Feedback preference', ru: 'Звук и вибрация' },
  statusVibration: { en: 'Vibration', ru: 'Вибрация' },
  statusQuality: { en: 'Quality preview', ru: 'Качество (просмотр)' },
  on: { en: 'on', ru: 'вкл' },
  off: { en: 'off', ru: 'выкл' },
  running: { en: 'running', ru: 'работает' },
  waiting: { en: 'waits for a tap', ru: 'ждёт касания' },
  supported: { en: 'supported', ru: 'есть' },
  notRead: { en: 'not read yet: silent', ru: 'ещё не прочитано: тишина' },
  missing: { en: 'not here', ru: 'нет' },
  high: { en: 'high', ru: 'высокое' },
  low: { en: 'low', ru: 'низкое' },
} satisfies Record<string, L10n>

/** Sample copy per type step: UI phrases from the spec, no medical claims. */
const SAMPLES: Record<TypeStep, L10n> = {
  display: { en: 'Week 20', ru: '20-я неделя' },
  title: { en: 'What your baby is building', ru: 'Что формируется у малыша на этой неделе' },
  lead: {
    en: 'Pick something you ate today, and follow it all the way to the baby.',
    ru: 'Выберите, что вы сегодня ели, и проследите его путь до самого малыша.',
  },
  body: {
    en: 'Your pregnancy stays on your phone. Nothing you enter is sent anywhere.',
    ru: 'Ваша беременность остаётся в вашем телефоне. Ничего из введённого никуда не отправляется.',
  },
  caption: { en: 'Drag to where you are now', ru: 'Проведите пальцем до своего срока' },
}

/** The longest words the UI is likely to show, at title size. */
const LONG_WORDS: L10n = { en: 'Gastroesophageal sphincter', ru: 'Двенадцатиперстная кишка' }

const COLOR_GROUPS: { title: L10n; names: ColorName[] }[] = [
  { title: S.surfaces, names: ['bg', 'bgDeep', 'bgRaised', 'panel', 'panelOpaque', 'scrim'] },
  { title: S.lines, names: ['line', 'lineStrong', 'fill', 'fillStrong'] },
  { title: S.textGroup, names: ['text', 'textMuted', 'onAccent'] },
  { title: S.meaning, names: ['accent', 'accentSoft', 'accentCool', 'focus', 'baby', 'babySoft', 'gate', 'gateSoft', 'urgent', 'urgentSoft'] },
  { title: S.scene, names: ['keyLight', 'rimLight', 'fillLight', 'bloodRich', 'bloodPoor'] },
]

/** A UI string in the specimen's language, typeset (no hanging prepositions, numbers kept with units). */
const say = (l: L10n, lang: Lang) => typeset(tr(l, lang), lang)

const isTextColor = (n: ColorName): n is (typeof TEXT_COLORS)[number] => (TEXT_COLORS as readonly string[]).includes(n)
const fmt = (x: number, digits = 1) => x.toFixed(digits)

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="feel-section" id={id} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="feel-h2">
        {title}
      </h2>
      {note && <p className="feel-note">{note}</p>}
      {children}
    </section>
  )
}

function Swatch({ name, lang }: { name: ColorName; lang: Lang }) {
  const value = COLOR[name]
  const text = isTextColor(name)
  const onBg = text ? contrastRatio(value, COLOR.bg) : name === 'onAccent' ? contrastRatio(value, COLOR.accent) : null
  const onPanel = text ? contrastRatio(value, COLOR.panel) : null
  return (
    <div className="feel-swatch">
      <div className="feel-chip">
        <div style={{ background: value }} />
        {name === 'onAccent' && <span style={{ background: COLOR.accent, color: value }}>Aa</span>}
        {text && <span style={{ color: value }}>Aa</span>}
      </div>
      <div className="feel-swatch-meta">
        <code>{name}</code>
        <span className="feel-mono">{value.replace('rgba', '').replace(/\s/g, '')}</span>
        {onBg !== null && (
          <span className={onBg >= AA_TEXT ? 'feel-pass' : 'feel-fail'}>
            {fmt(onBg)} {say(name === 'onAccent' ? S.onAccent : S.onBg, lang)}
          </span>
        )}
        {onPanel !== null && (
          <span className={onPanel >= AA_TEXT ? 'feel-pass' : 'feel-fail'}>
            {fmt(onPanel)} {say(S.onPanel, lang)}
          </span>
        )}
      </div>
    </div>
  )
}

function CurvePlot({ name }: { name: EaseName }) {
  const d = useMemo(() => {
    const f = ease[name]
    const pts: string[] = []
    for (let i = 0; i <= 48; i++) {
      const t = i / 48
      pts.push(`${(4 + t * 56).toFixed(2)},${(60 - f(t) * 56).toFixed(2)}`)
    }
    return `M${pts.join(' L')}`
  }, [name])
  return (
    <svg className="feel-plot" viewBox="0 0 64 64" aria-hidden="true">
      <path className="feel-plot-axis" d="M4 60 H60 M4 60 V4" />
      <path className="feel-plot-curve" d={d} />
    </svg>
  )
}

/** Which duration each curve is shown with: its typical use. */
const CURVE_DURATION: Record<EaseName, DurationName> = { standard: 'base', enter: 'base', exit: 'base', inOut: 'scene', breathe: 'gentle' }

function MotionDemo({ lang, reduced }: { lang: Lang; reduced: boolean }) {
  const [run, replay] = useReducer((n: number) => n + 1, 0)
  const [cardIn, setCardIn] = useState(true)
  const [staggerRun, replayStagger] = useReducer((n: number) => n + 1, 0)
  return (
    <>
      {reduced && <p className="feel-note feel-note-strong">{say(S.reducedOn, lang)}</p>}
      <div className="feel-curves">
        {(Object.keys(EASE) as EaseName[]).map((name) => (
          <div key={name} className="feel-curve">
            <CurvePlot name={name} />
            <div className="feel-curve-body">
              <div className="feel-curve-head">
                <code>{name}</code>
                <span className="feel-mono">{EASE[name].join(', ')}</span>
              </div>
              <div className="feel-track">
                <div
                  className={`feel-runner ${run % 2 ? 'is-end' : ''}`}
                  style={{ '--run-ease': `var(--ease-${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)})`, '--run-dur': `var(--dur-${CURVE_DURATION[name]})` } as CSSProperties}
                >
                  <span />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      <button className="feel-button" onClick={replay}>
        {say(S.play, lang)}
      </button>

      <h3 className="feel-h3">{say(S.durations, lang)}</h3>
      <div className="feel-durations">
        {(['instant', 'quick', 'base', 'gentle', 'scene', 'crossfade'] as const).map((k) => (
          <div key={k} className="feel-duration">
            <code>{k}</code>
            <div className="feel-bar" style={{ width: `${(DURATION[k] / DURATION.scene) * 100}%` }} />
            <span className="feel-mono">
              {Math.round(DURATION[k] * 1000)}
              {k !== 'crossfade' && ` / ${Math.round(exitDuration(k) * 1000)}`} ms
            </span>
          </div>
        ))}
      </div>

      <h3 className="feel-h3">{say(S.stagger, lang)}</h3>
      <div className="feel-stagger" key={staggerRun}>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} style={{ animationDelay: `${staggerDelay(i, 5)}s` }} />
        ))}
      </div>
      <button className="feel-button" onClick={replayStagger}>
        {say(S.play, lang)}
      </button>

      <h3 className="feel-h3">{say(S.enterExit, lang)}</h3>
      <div className="feel-stage">
        <div className={`feel-card ${cardIn ? 'is-in' : 'is-out'}`}>{say(S.card, lang)}</div>
      </div>
      <button className="feel-button" onClick={() => setCardIn((v) => !v)}>
        {say(cardIn ? S.hide : S.show, lang)}
      </button>
    </>
  )
}

const RAW_RANGE = WEEK_MAX - WEEK_MIN
const pct = (week: number) => ((week - WEEK_MIN) / RAW_RANGE) * 100

function DetentDemo({ lang }: { lang: Lang }) {
  const [week, setWeek] = useState(20)
  const drag = useRef<{ tick: (raw: number) => number | null } | null>(null)
  const settle = useRef(0)

  const rawFrom = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return WEEK_MIN + Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * RAW_RANGE
  }
  const settleTo = (from: number) => {
    cancelAnimationFrame(settle.current)
    const target = detentRest(from)
    let x = from
    let prev = performance.now()
    const step = (now: number) => {
      x = damp(x, target, DAMPING.settle, (now - prev) / 1000)
      prev = now
      if (Math.abs(x - target) < 0.005) return setWeek(target)
      setWeek(x)
      settle.current = requestAnimationFrame(step)
    }
    settle.current = requestAnimationFrame(step)
  }
  useEffect(() => () => cancelAnimationFrame(settle.current), [])

  const shown = Math.round(week)
  return (
    <>
      <p className="feel-note">{say(S.detentNote, lang)}</p>
      <div className="feel-week" aria-live="polite">
        {say(S.week, lang).replace('{n}', String(shown))}
      </div>
      <div
        className="feel-slider"
        role="slider"
        tabIndex={0}
        aria-label={say(S.detents, lang)}
        aria-valuemin={WEEK_MIN}
        aria-valuemax={WEEK_MAX}
        aria-valuenow={shown}
        onPointerDown={(e) => {
          unlockAudio()
          e.currentTarget.setPointerCapture(e.pointerId)
          cancelAnimationFrame(settle.current)
          const raw = rawFrom(e)
          drag.current = { tick: detentTicker(raw) }
          setWeek(detentWeek(raw))
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          const raw = rawFrom(e)
          if (drag.current.tick(raw) !== null) feedback('detent', 'detent')
          setWeek(detentWeek(raw))
        }}
        onPointerUp={(e) => {
          if (!drag.current) return
          drag.current = null
          settleTo(detentWeek(rawFrom(e)))
        }}
        onPointerCancel={() => {
          drag.current = null
          settleTo(week)
        }}
        onKeyDown={(e) => {
          const dir = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0
          if (!dir) return
          e.preventDefault()
          const next = KEY_WEEKS.find((k) => (dir > 0 ? k > shown : false)) ?? [...KEY_WEEKS].reverse().find((k) => dir < 0 && k < shown)
          if (next !== undefined) {
            feedback('detent', 'detent')
            settleTo(next)
          }
        }}
      >
        <div className="feel-slider-track" />
        {KEY_WEEKS.map((k) => (
          <span key={k} className={`feel-slider-key ${shown === k ? 'is-on' : ''}`} style={{ left: `${pct(k)}%` }} />
        ))}
        <div className="feel-slider-thumb" style={{ left: `${pct(week)}%` }} />
      </div>
    </>
  )
}

function SoundDemo({ lang, onPlayed }: { lang: Lang; onPlayed: () => void }) {
  const [measures, setMeasures] = useState<Partial<Record<CueId, CueMeasure>>>({})
  useEffect(() => {
    if (typeof OfflineAudioContext === 'undefined') return
    let cancelled = false
    void (async () => {
      for (const id of CUE_IDS) {
        const m = await measureCue(id).catch(() => null)
        if (cancelled) return
        if (m) setMeasures((prev) => ({ ...prev, [id]: m }))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const playJourney = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    for (let i = 0; i < 9; i++) timers.current.push(window.setTimeout(() => playCue('stop', { progress: i / 8 }), i * 600))
    timers.current.push(window.setTimeout(() => feedback('arrive', 'success'), 9 * 600 + 300))
  }

  return (
    <>
      <div className="feel-cues">
        {CUE_IDS.map((id) => {
          const m = measures[id]
          return (
            <button
              key={id}
              className="feel-cue"
              onPointerDown={unlockAudio}
              onClick={() => {
                playCue(id)
                onPlayed()
              }}
            >
              <span className="feel-cue-head">
                <code>{id}</code>
                {m && (
                  <span className="feel-mono">
                    {fmt(m.peakDb)} dBFS · {Math.round(m.audibleMs)} ms · {Math.round(m.centroidHz)} Hz
                  </span>
                )}
              </span>
              {m && (
                <span className="feel-mono">
                  {say(S.phone, lang)} ≈ {fmt(m.smallSpeakerPeakDb)} dBFS
                </span>
              )}
              <span className="feel-cue-text">{CUES[id].character}</span>
            </button>
          )
        })}
      </div>
      <button className="feel-button" onPointerDown={unlockAudio} onClick={() => (playJourney(), onPlayed())}>
        {say(S.journey, lang)}
      </button>
    </>
  )
}

function HapticDemo({ lang }: { lang: Lang }) {
  const supported = hapticsSupported()
  return (
    <>
      {!supported && <p className="feel-note feel-note-strong">{say(S.noVibration, lang)}</p>}
      <div className="feel-haptics">
        {HAPTIC_IDS.map((id) => {
          const p = HAPTIC_PATTERNS[id]
          const parts = Array.isArray(p) ? p : [p]
          return (
            <button key={id} className="feel-haptic" onClick={() => haptic(id)}>
              <code>{id}</code>
              <span className="feel-pattern" aria-hidden="true">
                {parts.map((ms, i) => (
                  <span key={i} className={i % 2 ? 'is-gap' : 'is-pulse'} style={{ width: `${(ms / 150) * 100}%` }} />
                ))}
              </span>
              <span className="feel-mono">{parts.join(' · ')} ms</span>
            </button>
          )
        })}
      </div>
    </>
  )
}

export function Showcase() {
  const appLang = useApp((s) => s.lang)
  const [lang, setLang] = useState<Lang>(appLang)
  const [quality, setQuality] = useState<'high' | 'low'>('high')
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const reduced = usePrefersReducedMotion()
  const feedbackOn = useProfile((s) => s.feedback)
  const hydrated = useProfile((s) => s.hydrated)
  const t = (l: L10n) => say(l, lang)

  useEffect(() => applyDesignTokens(), [])

  const status: [L10n, string][] = [
    [S.statusMotion, t(reduced ? S.on : S.off)],
    [S.statusSound, t(audioRunning() ? S.running : S.waiting)],
    [S.statusFeedback, t(!hydrated ? S.notRead : feedbackOn ? S.on : S.off)],
    [S.statusVibration, t(hapticsSupported() ? S.supported : S.missing)],
  ]

  return (
    <div className="feel-showcase" lang={lang} data-quality={quality} onPointerDown={unlockAudio}>
      <header className="feel-header">
        <div className="feel-header-row">
          <h1 className="feel-h1">Inside Nine · feel</h1>
          <div className="feel-seg" role="group" aria-label="Language">
            {(['en', 'ru'] as const).map((l) => (
              <button key={l} aria-pressed={lang === l} className={lang === l ? 'is-on' : ''} onClick={() => setLang(l)}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <p className="feel-lead">{t(S.subtitle)}</p>
        <dl className="feel-status">
          {status.map(([k, v]) => (
            <div key={k.en}>
              <dt>{t(k)}</dt>
              <dd>{v}</dd>
            </div>
          ))}
          <div>
            <dt>{t(S.statusQuality)}</dt>
            <dd>
              <button className="feel-link" onClick={() => setQuality((q) => (q === 'high' ? 'low' : 'high'))}>
                {t(quality === 'high' ? S.high : S.low)}
              </button>
            </dd>
          </div>
        </dl>
      </header>

      <Section id="feel-colour" title={t(S.colour)} note={t(S.colourNote)}>
        {COLOR_GROUPS.map((g) => (
          <div key={g.title.en}>
            <h3 className="feel-h3">{t(g.title)}</h3>
            <div className="feel-swatches">
              {g.names.map((n) => (
                <Swatch key={n} name={n} lang={lang} />
              ))}
            </div>
          </div>
        ))}
      </Section>

      <Section id="feel-type" title={t(S.type)} note={t(S.typeNote)}>
        {[...TYPE_STEPS].reverse().map((step) => (
          <div key={step} className="feel-type-row">
            <div className="feel-type-meta">
              <code>{step}</code>
              <span className="feel-mono">
                {TYPE[step].size}/{Math.round(TYPE[step].size * TYPE[step].line)} · {TYPE[step].weight}
              </span>
            </div>
            <p className={`feel-type-${step}`}>{t(SAMPLES[step])}</p>
          </div>
        ))}
        <div className="feel-type-row">
          <div className="feel-type-meta">
            <code>title</code>
            <span className="feel-mono">{t(S.longest)}</span>
          </div>
          <p className="feel-type-title">{t(LONG_WORDS)}</p>
        </div>
        <div className="feel-backdrop">
          <div className="feel-panel">
            <p className="feel-type-caption feel-muted">{t(S.onScene)}</p>
            <p className="feel-type-lead">{t(SAMPLES.lead)}</p>
          </div>
        </div>
      </Section>

      <Section id="feel-shape" title={t(S.shape)}>
        <div className="feel-spaces">
          {Object.entries(SPACE).map(([k, px]) => (
            <div key={k} className="feel-space">
              <code>{k}</code>
              <span className="feel-space-bar" style={{ width: px }} />
              <span className="feel-mono">{px}</span>
            </div>
          ))}
        </div>
        <div className="feel-radii">
          {(Object.keys(RADIUS) as (keyof typeof RADIUS)[]).map((k) => (
            <div key={k} className="feel-radius" style={{ borderRadius: `var(--radius-${k})` }}>
              <code>{k}</code>
            </div>
          ))}
        </div>
        <div className="feel-elevations">
          {(Object.keys(ELEVATION) as (keyof typeof ELEVATION)[]).map((k) => (
            <div key={k} className="feel-elevation" style={{ boxShadow: `var(--elev-${k})` }}>
              <code>{k}</code>
            </div>
          ))}
          <div className="feel-touch">
            <span style={{ width: TOUCH_MIN, height: TOUCH_MIN }} />
            <span className="feel-muted">
              {t(S.touch)} · {TOUCH_MIN} px
            </span>
          </div>
        </div>
      </Section>

      <Section id="feel-motion" title={t(S.motion)} note={t(S.motionNote)}>
        <MotionDemo lang={lang} reduced={reduced} />
        <h3 className="feel-h3">{t(S.detents)}</h3>
        <DetentDemo lang={lang} />
      </Section>

      <Section id="feel-sound" title={t(S.sound)} note={t(S.soundNote)}>
        <SoundDemo lang={lang} onPlayed={refresh} />
      </Section>

      <Section id="feel-haptics" title={t(S.haptics)} note={t(S.hapticsNote)}>
        <HapticDemo lang={lang} />
      </Section>
    </div>
  )
}

export default Showcase
