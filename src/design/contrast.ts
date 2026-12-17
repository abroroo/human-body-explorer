/**
 * WCAG 2 contrast, for the token tests and the design showcase. Pure. Colours are the two forms the
 * tokens use: `#rrggbb` and `rgba(r, g, b, a)`.
 */

export type Rgba = readonly [r: number, g: number, b: number, a: number]

export function parseColor(css: string): Rgba {
  const s = css.trim()
  const hex = /^#([0-9a-f]{6})$/i.exec(s)
  if (hex) {
    const n = parseInt(hex[1], 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1]
  }
  const fn = /^rgba?\(([^)]+)\)$/i.exec(s)
  if (fn) {
    const p = fn[1].split(',').map((x) => Number(x.trim()))
    if (p.length >= 3 && p.every((x) => Number.isFinite(x))) return [p[0], p[1], p[2], p[3] ?? 1]
  }
  throw new Error(`unsupported colour: ${css}`)
}

/** `fg` painted over an opaque `bg` (source-over). */
export function composite(fg: Rgba, bg: Rgba): Rgba {
  const a = fg[3]
  return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1]
}

const channel = (c: number) => {
  const s = c / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

/** Relative luminance of an opaque colour (WCAG 2). */
export const luminance = (c: Rgba) => 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2])

/**
 * Contrast ratio of `fg` on `bg` (1 to 21). Translucent colours are composited first: `bg` over
 * `backdrop` (default white, the worst case behind a dark panel), then `fg` over the result.
 */
export function contrastRatio(fg: string, bg: string, backdrop = '#ffffff'): number {
  const base = composite(parseColor(bg), parseColor(backdrop))
  const top = composite(parseColor(fg), base)
  const a = luminance(top)
  const b = luminance(base)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

/** WCAG AA for body text. */
export const AA_TEXT = 4.5
