/**
 * Small text helpers shared by every workstream. Owned by the lead; frozen while workstreams run.
 */
import type { L10n, Lang } from '../core/types'

/** Spec principle 3: one idea per screen, at most about 40 words. Tests use this limit. */
export const MAX_WORDS_PER_SCREEN = 40

/** Words in a string (numbers and hyphenated words count once). */
export const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length

/**
 * Fills the {fromFood} token of a content sentence. Content never inflects food names itself, so
 * Russian stays grammatical: each food carries its own "from this …" phrase.
 */
export function fillTemplate(text: L10n, lang: Lang, vars: { fromFood?: L10n } = {}): string {
  const s = text[lang]
  return vars.fromFood ? s.replaceAll('{fromFood}', vars.fromFood[lang]) : s
}

/** Both languages filled, for building tour captions (which are L10n). */
export const fillL10n = (text: L10n, vars: { fromFood?: L10n } = {}): L10n => ({
  en: fillTemplate(text, 'en', vars),
  ru: fillTemplate(text, 'ru', vars),
})
