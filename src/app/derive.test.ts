import { describe, expect, it } from 'vitest'
import { EARLY_PLACENTA_WEEK } from '../content'
import { emptyProfile } from '../shared/profile'
import { dueDateFromWeek, parseIsoDate } from '../shared/week'
import {
  completedWeeks,
  CSS_PX_PER_CM,
  dateOrder,
  formatDate,
  gateOffered,
  newDots,
  parseTypedDate,
  realSize,
  visibleRedFlags,
  weekHeader,
} from './derive'

const TODAY = '2026-12-17'
const due = (week: number) => dueDateFromWeek(week, parseIsoDate(TODAY)!)
const profile = (patch = {}) => ({ ...emptyProfile(), ...patch })

describe('the week', () => {
  it('counts completed weeks, keeping a week that rests on a tick whole', () => {
    expect(completedWeeks(23.99)).toBe(24)
    expect(completedWeeks(23.5)).toBe(23)
  })
})

describe('the header', () => {
  it('shows the own week, a scrubbed week, a guest week or nothing when paused', () => {
    const p = profile({ mode: 'pregnant', dueDate: due(24 + 3 / 7) })
    expect(weekHeader(p, null, TODAY)).toEqual({ kind: 'own', week: 24, day: 3, trimester: 2 })
    expect(weekHeader(p, 31.2, TODAY)).toEqual({ kind: 'looking', week: 31, trimester: 3, own: 24 })
    expect(weekHeader(profile({ mode: 'guest' }), null, TODAY)).toEqual({ kind: 'guest', week: 20, trimester: 2 })
    expect(weekHeader(profile({ mode: 'guest' }), 10, TODAY)).toEqual({ kind: 'guest', week: 10, trimester: 1 })
    expect(weekHeader({ ...p, paused: true }, null, TODAY)).toEqual({ kind: 'paused' })
  })

  it('moves on by itself as today changes', () => {
    const p = profile({ mode: 'pregnant', dueDate: due(24) })
    expect(weekHeader(p, null, '2026-12-24')).toMatchObject({ week: 25, day: 0 })
  })
})

describe('the new dot', () => {
  it('marks this week\'s baby sentence until it is seen, and nothing while paused', () => {
    const p = profile({ mode: 'pregnant', dueDate: due(21) })
    expect(newDots(p, TODAY).baby).toBe(true)
    expect(newDots({ ...p, seen: ['week:20'] }, TODAY).baby).toBe(false)
    // the next band brings a new dot by itself
    expect(newDots({ ...p, seen: ['week:20'] }, '2027-01-14').baby).toBe(true)
    expect(newDots({ ...p, paused: true }, TODAY)).toEqual({ baby: false, questions: [] })
  })
})

describe('the baby at real size', () => {
  it('draws it at its real length while it fits, then next to a hand', () => {
    expect(realSize(0, 300)).toBeNull()
    expect(realSize(1.6, 300)).toEqual({ kind: 'actual', px: 1.6 * CSS_PX_PER_CM })
    const big = realSize(35, 300)
    expect(big?.kind).toBe('hand')
    if (big?.kind === 'hand') {
      expect(Math.max(big.babyPx, big.handPx)).toBeCloseTo(300)
      expect(big.babyPx / big.handPx).toBeCloseTo(35 / 18.5)
    }
  })
})

describe('the typed due date', () => {
  it('reads the locale order', () => {
    expect(dateOrder('en-US')).toBe('mdy')
    expect(dateOrder('en-GB')).toBe('dmy')
    expect(dateOrder('ru-RU')).toBe('dmy')
  })

  it('parses any separators, ISO, and two-digit years; rejects impossible dates', () => {
    expect(parseTypedDate('6.5.2027', 'dmy')).toBe('2027-05-06')
    expect(parseTypedDate('05/06/27', 'mdy')).toBe('2027-05-06')
    expect(parseTypedDate('2027-05-06', 'mdy')).toBe('2027-05-06')
    expect(parseTypedDate('06 05 2027', 'dmy')).toBe('2027-05-06')
    expect(parseTypedDate('31.02.2027', 'dmy')).toBeNull()
    expect(parseTypedDate('6.5', 'dmy')).toBeNull()
    expect(parseTypedDate('', 'dmy')).toBeNull()
  })

  it('writes dates in the app language', () => {
    expect(formatDate('2027-05-06', 'en-GB')).toBe('6 May 2027')
    expect(formatDate('2027-05-06', 'ru-RU')).toMatch(/^6 мая 2027/)
  })
})

describe('red flags while paused', () => {
  const flags = [{ id: 'bleeding' }, { id: 'reducedMovements' }]
  it('shows every flag by default, paused or not', () => {
    expect(visibleRedFlags(flags, false)).toEqual(flags)
    expect(visibleRedFlags(flags, true)).toEqual(flags)
  })
  it('hides only what the one rule lists, and only while paused', () => {
    expect(visibleRedFlags(flags, true, ['reducedMovements'])).toEqual([{ id: 'bleeding' }])
    expect(visibleRedFlags(flags, false, ['reducedMovements'])).toEqual(flags)
  })
})

describe('the placenta gate by week', () => {
  it('is offered from the week the content says the placenta has taken over', () => {
    expect(gateOffered(EARLY_PLACENTA_WEEK)).toBe(true)
    expect(gateOffered(EARLY_PLACENTA_WEEK - 0.5)).toBe(false)
    expect(gateOffered(40)).toBe(true)
  })
})
