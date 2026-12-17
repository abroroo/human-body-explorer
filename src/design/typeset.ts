/**
 * Small typesetting for UI copy, applied at render time (the content stays plain text):
 * - a number, with an ordinal ending if it has one, stays with the word after it ("200 mg",
 *   "20-я неделя", "150 мс");
 * - in Russian, one- and two-letter words (в, с, и, к, на, по, не, ...) stay with the next word,
 *   as Russian typesetting expects, so no line ends on a hanging preposition; the particles же,
 *   ли, бы stay with the word before them; a spaced dash stays with the word before it.
 * Uses non-breaking spaces only: the words, and what a screen reader reads, do not change.
 *
 * Use: `typeset(tr(text, lang), lang)` for captions, titles and buttons.
 */
import type { Lang } from '../core/types'

const NBSP = '\u00a0'

export function typeset(text: string, lang: Lang): string {
  let out = text.replace(/(\d(?:[-–][a-zа-яё]{1,3})?)[ \t]+(?=[^\s\d])/gi, `$1${NBSP}`)
  if (lang === 'ru') {
    out = out
      .replace(/[ \t]+(же|ли|бы)(?=[\s.,!?;:)»]|$)/gi, `${NBSP}$1`)
      .replace(/(?<=^|[\s\u00a0(«„"'])(?!(?:же|ли|бы)(?![а-яё]))([а-яё]{1,2})[ \t]+/gi, `$1${NBSP}`)
      .replace(/[ \t]+(—|–)(?=\s)/g, `${NBSP}$1`)
  }
  return out
}
