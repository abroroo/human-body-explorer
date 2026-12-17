/**
 * The week model, shared by every workstream. Owned by the lead; frozen while workstreams run.
 *
 * Conventions
 * - Gestational age counts from the first day of the last period; the due date is day 280 (40+0).
 * - "Week N" means N completed weeks (N+0 to N+6), the clinical "N weeks pregnant".
 * - Dates are local calendar dates written as ISO yyyy-mm-dd. No times, no time zones.
 */
import { KEY_WEEKS, type KeyWeek } from './types'

/** Scene range of the 40-week body and of "drag to now". */
export const WEEK_MIN = 4
export const WEEK_MAX = 40
/** Scene week before the user has set theirs (first run, guest mode). Lead default. */
export const DEFAULT_WEEK = 20
export const DAYS_TO_DUE = 280

const MS_PER_DAY = 86_400_000
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

export const clampWeek = (week: number) => (Number.isFinite(week) ? Math.min(WEEK_MAX, Math.max(WEEK_MIN, week)) : DEFAULT_WEEK)

/** Day number of a local calendar date, safe across daylight-saving changes. */
const dayNumber = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS_PER_DAY)

/** Parses a strict yyyy-mm-dd local date; null if malformed or not a real date. */
export function parseIsoDate(s: string | null | undefined): Date | null {
  const m = s ? ISO_DATE.exec(s) : null
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(y, mo - 1, d)
  return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d ? date : null
}

export function toIsoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export interface GestationalAge {
  /** days since the start of pregnancy (may be negative or past 280 for odd inputs) */
  days: number
  /** completed weeks: the "week N" shown to the user */
  weeks: number
  /** day within the week, 0..6 */
  day: number
}

/** Gestational age on `today` for a pregnancy due on `dueDate`. Null if the date is malformed. */
export function gestationalAge(dueDate: string, today: Date = new Date()): GestationalAge | null {
  const due = parseIsoDate(dueDate)
  if (!due) return null
  const days = DAYS_TO_DUE - (dayNumber(due) - dayNumber(today))
  const weeks = Math.floor(days / 7)
  return { days, weeks, day: days - weeks * 7 }
}

/** Due date for someone who is `week` weeks (fractions allowed) pregnant on `today`. Used by "drag to now". */
export function dueDateFromWeek(week: number, today: Date = new Date()): string {
  const days = Math.round(clampWeek(week) * 7)
  const due = new Date(today.getFullYear(), today.getMonth(), today.getDate() + (DAYS_TO_DUE - days))
  return toIsoDate(due)
}

/**
 * Whether a typed due date is plausible for an ongoing pregnancy: from 2 weeks ago (overdue) to
 * 42 weeks ahead. The shell shows a gentle message otherwise.
 */
export function isPlausibleDueDate(dueDate: string, today: Date = new Date()): boolean {
  const ga = gestationalAge(dueDate, today)
  return !!ga && ga.days >= -14 && ga.days <= DAYS_TO_DUE + 14
}

/** The scene week (float, clamped) for a due date; DEFAULT_WEEK if the date is malformed. */
export function sceneWeekFromDueDate(dueDate: string, today: Date = new Date()): number {
  const ga = gestationalAge(dueDate, today)
  return ga ? clampWeek(ga.days / 7) : DEFAULT_WEEK
}

/**
 * The week the 3D body shows: the week being scrubbed if any, else the user's own week from the
 * due date, else DEFAULT_WEEK (first run, guest). This is the only definition of the scene week;
 * read it through shared/selectors.ts getSceneWeek().
 */
export function sceneWeek(scrubWeek: number | null, dueDate: string | null, today: string): number {
  if (scrubWeek !== null) return clampWeek(scrubWeek)
  const day = parseIsoDate(today)
  return dueDate && day ? sceneWeekFromDueDate(dueDate, day) : DEFAULT_WEEK
}

/**
 * Key week whose content covers `week`: the nearest key week, ties going to the earlier one.
 * Bands: 8 for <=10, 12 for (10,14], 16 for (14,18], 20 for (18,22], 24 for (22,26],
 * 28 for (26,30], 32 for (30,36], 40 for >36.
 */
export function keyWeekFor(week: number): KeyWeek {
  let best: KeyWeek = KEY_WEEKS[0]
  for (const k of KEY_WEEKS) if (Math.abs(k - week) < Math.abs(best - week)) best = k
  return best
}

/**
 * Which two fetus stages to blend at `week` (workstream B): stage a, stage b, and t from 0 (a) to
 * 1 (b). Below week 8 both are 8 with t = 0; week 40 is a = 32, b = 40, t = 1.
 */
export function stageBlend(week: number): { a: KeyWeek; b: KeyWeek; t: number } {
  const w = clampWeek(week)
  if (w <= KEY_WEEKS[0]) return { a: KEY_WEEKS[0], b: KEY_WEEKS[0], t: 0 }
  for (let i = 0; i < KEY_WEEKS.length - 1; i++) {
    const a = KEY_WEEKS[i], b = KEY_WEEKS[i + 1]
    if (w <= b) return { a, b, t: (w - a) / (b - a) }
  }
  const last = KEY_WEEKS[KEY_WEEKS.length - 1]
  return { a: last, b: last, t: 0 }
}

export const trimesterOf = (week: number): 1 | 2 | 3 => (week < 14 ? 1 : week < 28 ? 2 : 3)
