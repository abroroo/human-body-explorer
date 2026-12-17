import type { ReactNode } from 'react'
import { FOODS } from '../../content'
import { useApp } from '../../core/store'
import type { Lang } from '../../core/types'
import { feedback } from '../../feedback'
import { SUBSTANCE_INFO } from '../../shared/substances'
import type { FoodId } from '../../shared/types'
import { APP_UI, t } from '../i18n'
import { FoodArt } from './FoodArt'
import { stagger } from './Presence'
import './common.css'

const LANG_NAME: Record<Lang, string> = { en: 'English', ru: 'Русский' }

/** Switches between the two languages; it names the other one in its own language. */
export function LangToggle() {
  const lang = useApp((s) => s.lang)
  const other: Lang = lang === 'en' ? 'ru' : 'en'
  return (
    <button
      className="app-btn app-lang"
      lang={other}
      onClick={() => {
        feedback('tap', 'tap')
        useApp.getState().setLang(other)
      }}
      aria-label={`${t(APP_UI.language, lang)}: ${LANG_NAME[other]}`}
    >
      {other.toUpperCase()}
    </button>
  )
}

/** The top of a first-run screen: the quiet wordmark and the language. */
export function OnboardingTop() {
  const lang = useApp((s) => s.lang)
  return (
    <header className="app-top app-scrim-top" data-avoid="top">
      <p className="app-wordmark">{t(APP_UI.appName, lang)}</p>
      <LangToggle />
    </header>
  )
}

/**
 * One food as a tap target: the content's glyph, its name, and the colours of the particles it
 * becomes on its journey (SUBSTANCE_INFO), so the plate already hints at what follows.
 */
export function FoodButton({
  id,
  index,
  onPick,
  pending,
  style,
  className = '',
}: {
  id: FoodId
  index: number
  onPick: (id: FoodId) => void
  pending?: boolean
  style?: React.CSSProperties
  className?: string
}) {
  const lang = useApp((s) => s.lang)
  const food = FOODS[id] as (typeof FOODS)[FoodId] | undefined
  if (!food) return null
  return (
    <button className={`app-food app-enter ${pending ? 'is-pending' : ''} ${className}`} style={{ ...stagger(index + 2), ...style }} onClick={() => onPick(id)}>
      <span className="app-food-glyph" aria-hidden="true">
        <FoodArt id={id} />
      </span>
      <span className="app-food-name">{t(food.name, lang)}</span>
      <span className="app-food-dots" aria-hidden="true">
        {food.journey.map((s) => (
          <i key={s} style={{ background: SUBSTANCE_INFO[s].color }} />
        ))}
      </span>
    </button>
  )
}

/** A round plate with foods spaced evenly around it, the first at the top (any number of foods). */
export function Plate({ foods, onPick, pending, label }: { foods: readonly FoodId[]; onPick: (id: FoodId) => void; pending: FoodId | null; label: string }) {
  return (
    <div className="app-plate app-enter" role="group" aria-label={label} style={stagger(1)}>
      <div className="app-plate-dish" aria-hidden="true" />
      {foods.map((id, i) => {
        const a = (i / foods.length) * 2 * Math.PI - Math.PI / 2
        return (
          <FoodButton
            key={id}
            id={id}
            index={i}
            onPick={onPick}
            pending={pending === id}
            style={{ left: `${50 + Math.cos(a) * 31}%`, top: `${50 + Math.sin(a) * 31}%` }}
          />
        )
      })}
    </div>
  )
}

/** A labelled on/off switch with a hint line. */
export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: ReactNode; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="app-toggle">
      <span className="app-toggle-text">
        <span className="app-body">{label}</span>
        {hint && <span className="app-caption app-muted">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="app-toggle-track" aria-hidden="true" />
    </label>
  )
}
