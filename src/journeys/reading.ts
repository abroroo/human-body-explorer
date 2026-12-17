import type { L10n } from '../core/types'

/**
 * How long a line takes to read, one rule for meal steps and question beats: its characters in
 * the language with more of them, at about 15 a second (characters track reading time across
 * English and Russian better than words). The journey id carries no language, so one journey must
 * read well in both: the longer text sets the time. `settle` is the time a step needs before
 * reading starts (the camera's flight to it).
 */
export const READING = { charsPerSecond: 15, settle: 2 } as const

/** characters of a line in the language with more of them */
export const charsIn = (t: L10n) => Math.max(t.en.length, t.ru.length)

/** seconds to read a line (0 for none: the title alone is read at a glance) */
export const readSeconds = (t: L10n | undefined) => (t ? charsIn(t) / READING.charsPerSecond : 0)

/** a step's own time: settle (the camera's flight, or a share of the journey's pictures), then read */
export const stepSeconds = (t: L10n | undefined, settle: number = READING.settle) => settle + readSeconds(t)
