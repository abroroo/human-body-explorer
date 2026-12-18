/**
 * Pure derivations of the shell's screens (workstream A). Nothing here is stored: each is a
 * function of the profile, `today`, the scene week and the content tables. The week drag's detents
 * are the feel workstream's (src/design/detents.ts).
 */
import { EARLY_PLACENTA_WEEK, QUESTIONS } from '../content'
import type { Lang } from '../core/types'
import { userAge } from '../shared/selectors'
import { QUESTION_IDS, type PregnancyMode, type QuestionId } from '../shared/types'
import { keyWeekFor, parseIsoDate, sceneWeek, toIsoDate, trimesterOf } from '../shared/week'
import { questionSeenKey, weekSeenKey } from './flow'

// --- the week ------------------------------------------------------------------------------------

/** "Week N" means N completed weeks; a small tolerance keeps a week resting on a tick whole. */
export const completedWeeks = (week: number) => Math.floor(week + 0.02)

// --- the header ---------------------------------------------------------------------------------

export type WeekHeader =
  /** week content is paused: no week is shown */
  | { kind: 'paused' }
  /** the user's own week, today */
  | { kind: 'own'; week: number; day: number; trimester: 1 | 2 | 3 }
  /** looking at another week (dragged on the 40-week body); `own` is the user's week if known */
  | { kind: 'looking'; week: number; trimester: 1 | 2 | 3; own: number | null }
  /** a guest, or no due date yet: the default or a dragged week */
  | { kind: 'guest'; week: number; trimester: 1 | 2 | 3 }

interface ProfileView {
  mode: PregnancyMode | null
  dueDate: string | null
  paused: boolean
  seen: readonly string[]
}

export function weekHeader(p: ProfileView, scrubWeek: number | null, today: string): WeekHeader {
  if (p.paused) return { kind: 'paused' }
  const age = p.mode === 'pregnant' ? userAge(p.dueDate, today) : null
  const shown = completedWeeks(sceneWeek(scrubWeek, p.dueDate, today))
  if (age && scrubWeek === null) return { kind: 'own', week: age.weeks, day: age.day, trimester: trimesterOf(age.weeks) }
  if (age) return { kind: 'looking', week: shown, trimester: trimesterOf(shown), own: age.weeks }
  return { kind: 'guest', week: shown, trimester: trimesterOf(shown) }
}

// --- the quiet "new" dot ------------------------------------------------------------------------

export interface NewDots {
  /** this week's baby sentence has not been opened yet */
  baby: boolean
  /** questions common at this week, not asked yet */
  questions: QuestionId[]
}

/** What is new at the user's own week (a scrub does not count as the week arriving). */
export function newDots(p: ProfileView, today: string): NewDots {
  if (p.paused) return { baby: false, questions: [] }
  const week = sceneWeek(null, p.dueDate, today)
  const baby = !p.seen.includes(weekSeenKey(keyWeekFor(week)))
  const questions = QUESTION_IDS.filter((id) => {
    const q = QUESTIONS[id] as (typeof QUESTIONS)[typeof id] | undefined
    return !!q?.weeks && week >= q.weeks[0] && week <= q.weeks[1] && !p.seen.includes(questionSeenKey(id))
  })
  return { baby, questions }
}

// --- the baby at real size ------------------------------------------------------------------------

/** CSS reference pixels per centimetre (96 per inch; not calibrated per device, BUILD_PLAN.md 2). */
export const CSS_PX_PER_CM = 96 / 2.54
/** An adult hand, wrist crease to fingertip (illustrative outline, not a measurement). */
export const HAND_CM = 18.5

export type RealSize =
  | { kind: 'actual'; px: number }
  /** larger than the space: both drawn smaller, side by side, in true proportion */
  | { kind: 'hand'; babyPx: number; handPx: number }

export function realSize(lengthCm: number, availablePx: number): RealSize | null {
  if (!(lengthCm > 0) || !(availablePx > 0)) return null
  const px = lengthCm * CSS_PX_PER_CM
  if (px <= availablePx) return { kind: 'actual', px }
  const hand = HAND_CM * CSS_PX_PER_CM
  const k = availablePx / Math.max(px, hand)
  return { kind: 'hand', babyPx: px * k, handPx: hand * k }
}

// --- the typed due date ---------------------------------------------------------------------------

export type DateOrder = 'dmy' | 'mdy' | 'ymd'

/** Order of day, month and year in the user's locale (en-US: month first). */
export function dateOrder(locale: string): DateOrder {
  try {
    const parts = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(new Date(2027, 4, 6))
    const order = parts.filter((x) => x.type === 'day' || x.type === 'month' || x.type === 'year').map((x) => x.type[0])
    const s = order.join('')
    return s === 'mdy' || s === 'ymd' ? s : 'dmy'
  } catch {
    return 'dmy'
  }
}

/**
 * A typed date in the locale's order (any separators); a four-digit first number is read as
 * year-month-day. Two-digit years are 20xx. Null if it is not a real calendar date.
 */
export function parseTypedDate(text: string, order: DateOrder): string | null {
  const nums = text.match(/\d+/g)
  if (!nums || nums.length !== 3) return null
  const o: DateOrder = nums[0].length === 4 ? 'ymd' : order
  const n = nums.map(Number)
  const [d, m, y] = o === 'dmy' ? [n[0], n[1], n[2]] : o === 'mdy' ? [n[1], n[0], n[2]] : [n[2], n[1], n[0]]
  const year = y < 100 ? 2000 + y : y
  const iso = `${String(year).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const date = parseIsoDate(iso)
  return date ? toIsoDate(date) : null
}

/** The locale used to write dates in the app's language. */
export function dateLocale(lang: Lang, browser: string | undefined): string {
  if (lang === 'ru') return 'ru-RU'
  return browser && browser.toLowerCase().startsWith('en') ? browser : 'en-GB'
}

/** "6 May 2027" / "May 6, 2027" / "6 мая 2027 г." */
export function formatDate(iso: string, locale: string): string {
  const d = parseIsoDate(iso)
  if (!d) return iso
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(d)
}

// --- red flags while paused -------------------------------------------------------------------------

/**
 * Red flags hidden while week content is paused. Empty: by default a safety flag is never hidden
 * (the owner decides, for example about "baby moving less" after a loss); this list is the one rule.
 */
export const RED_FLAGS_HIDDEN_WHEN_PAUSED: readonly string[] = []

/** The red flags to show, by the one rule above. */
export function visibleRedFlags<T extends { id: string }>(flags: readonly T[], paused: boolean, hidden: readonly string[] = RED_FLAGS_HIDDEN_WHEN_PAUSED): T[] {
  return paused ? flags.filter((f) => !hidden.includes(f.id)) : [...flags]
}

// --- the placenta gate ----------------------------------------------------------------------------

/**
 * Whether the placenta gate is offered at a week: from the content's EARLY_PLACENTA_WEEK on. Before
 * it, the content says the placenta is still forming, and a mature villus would contradict it.
 */
export const gateOffered = (week: number) => week >= EARLY_PLACENTA_WEEK
