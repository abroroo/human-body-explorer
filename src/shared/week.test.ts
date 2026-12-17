import { describe, expect, it } from 'vitest'
import { fillTemplate, wordCount } from './text'
import {
  clampWeek,
  DEFAULT_WEEK,
  dueDateFromWeek,
  gestationalAge,
  isPlausibleDueDate,
  keyWeekFor,
  parseIsoDate,
  sceneWeekFromDueDate,
  stageBlend,
  toIsoDate,
} from './week'

const day = (iso: string) => parseIsoDate(iso)!

describe('dates', () => {
  it('parses strict ISO dates only', () => {
    expect(toIsoDate(day('2027-05-06'))).toBe('2027-05-06')
    expect(parseIsoDate('2027-02-30')).toBeNull()
    expect(parseIsoDate('2027-2-3')).toBeNull()
    expect(parseIsoDate('')).toBeNull()
    expect(parseIsoDate(null)).toBeNull()
  })
})

describe('gestational age', () => {
  it('is 40+0 on the due date and 20+0 twenty weeks before', () => {
    expect(gestationalAge('2027-05-06', day('2027-05-06'))).toEqual({ days: 280, weeks: 40, day: 0 })
    expect(gestationalAge('2027-05-06', day('2026-12-17'))).toEqual({ days: 140, weeks: 20, day: 0 })
    expect(gestationalAge('2027-05-06', day('2026-12-20'))).toEqual({ days: 143, weeks: 20, day: 3 })
  })

  it('is not shifted by daylight-saving changes', () => {
    // spans the March clock change in most northern time zones
    expect(gestationalAge('2027-04-15', day('2027-03-01'))!.days).toBe(280 - 45)
  })

  it('round-trips through "drag to now"', () => {
    const today = day('2026-12-17')
    expect(dueDateFromWeek(20, today)).toBe('2027-05-06')
    for (const w of [4, 8.5, 13, 27.3, 40]) {
      expect(sceneWeekFromDueDate(dueDateFromWeek(w, today), today)).toBeCloseTo(Math.round(w * 7) / 7, 6)
    }
  })

  it('rejects implausible typed dates', () => {
    const today = day('2026-12-17')
    expect(isPlausibleDueDate('2027-05-06', today)).toBe(true)
    expect(isPlausibleDueDate('2029-01-01', today)).toBe(false)
    expect(isPlausibleDueDate('2026-01-01', today)).toBe(false)
    expect(isPlausibleDueDate('not a date', today)).toBe(false)
    expect(sceneWeekFromDueDate('not a date', today)).toBe(DEFAULT_WEEK)
  })
})

describe('weeks', () => {
  it('clamps to the scene range', () => {
    expect(clampWeek(2)).toBe(4)
    expect(clampWeek(43)).toBe(40)
    expect(clampWeek(Number.NaN)).toBe(DEFAULT_WEEK)
  })

  it('maps weeks to the key-week bands', () => {
    const cases: [number, number][] = [[4, 8], [10, 8], [10.5, 12], [14, 12], [18, 16], [22, 20], [26, 24], [30, 28], [36, 32], [36.5, 40], [40, 40]]
    for (const [w, k] of cases) expect(keyWeekFor(w)).toBe(k)
  })

  it('blends adjacent fetus stages', () => {
    expect(stageBlend(5)).toEqual({ a: 8, b: 8, t: 0 })
    expect(stageBlend(10)).toEqual({ a: 8, b: 12, t: 0.5 })
    expect(stageBlend(36)).toEqual({ a: 32, b: 40, t: 0.5 })
    expect(stageBlend(40)).toEqual({ a: 32, b: 40, t: 1 })
  })
})

describe('text', () => {
  it('fills {fromFood} per language', () => {
    const text = { en: 'The calcium {fromFood} goes there.', ru: 'Кальций {fromFood} идёт туда.' }
    const fromFood = { en: 'from this yogurt', ru: 'из этого йогурта' }
    expect(fillTemplate(text, 'en', { fromFood })).toBe('The calcium from this yogurt goes there.')
    expect(fillTemplate(text, 'ru', { fromFood })).toBe('Кальций из этого йогурта идёт туда.')
  })

  it('counts words', () => {
    expect(wordCount('  One idea per   screen. ')).toBe(4)
    expect(wordCount('')).toBe(0)
  })
})
