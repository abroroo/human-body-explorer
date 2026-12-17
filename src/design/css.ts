/**
 * Publishes the tokens as CSS custom properties on :root, so stylesheets use the same values as the
 * 3D scene without a second copy. The shell calls applyDesignTokens() once at boot.
 * Variable names: --color-<name>, --font, --type-<step>-size/-line/-weight, --space-<name>,
 * --radius-<name>, --touch-min, --dur-<name> (ms), --ease-<name>.
 */
import { cssEase } from './motion'
import { COLOR, DURATION, EASE, RADIUS, SPACE, TOUCH_MIN, TYPE, type EaseName } from './tokens'

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

/** The variables as a plain record (also used by tests). */
export function tokenVariables(): Record<string, string> {
  const v: Record<string, string> = {}
  for (const [k, c] of Object.entries(COLOR)) v[`--color-${kebab(k)}`] = c
  v['--font'] = TYPE.family
  for (const step of ['caption', 'body', 'lead', 'title', 'display'] as const) {
    v[`--type-${step}-size`] = `${TYPE[step].size}px`
    v[`--type-${step}-line`] = String(TYPE[step].line)
    v[`--type-${step}-weight`] = String(TYPE[step].weight)
  }
  for (const [k, px] of Object.entries(SPACE)) v[`--space-${k}`] = `${px}px`
  for (const [k, px] of Object.entries(RADIUS)) v[`--radius-${k}`] = `${px}px`
  v['--touch-min'] = `${TOUCH_MIN}px`
  for (const [k, s] of Object.entries(DURATION)) v[`--dur-${k}`] = `${Math.round(s * 1000)}ms`
  for (const k of Object.keys(EASE) as EaseName[]) v[`--ease-${kebab(k)}`] = cssEase(k)
  return v
}

export function applyDesignTokens(root: HTMLElement = document.documentElement) {
  for (const [k, val] of Object.entries(tokenVariables())) root.style.setProperty(k, val)
}
