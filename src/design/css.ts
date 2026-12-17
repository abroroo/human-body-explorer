/**
 * Publishes the tokens as CSS custom properties, so stylesheets use the same values as the 3D scene
 * without a second copy. This file is the only source of CSS variables. The shell calls
 * applyDesignTokens() once at boot.
 *
 * Variables (all from tokens.ts):
 * - `--color-<name>`
 * - `--font`, `--type-numeric`; per step (caption, body, lead, title, display): `--type-<step>`
 *   (a `font` shorthand: `font: var(--type-lead)`), `--type-<step>-size`, `-line`, `-weight`,
 *   `-tracking`
 * - `--space-<name>`, `--radius-<name>`, `--touch-min`, `--elev-<name>` (box-shadow),
 *   `--blur-<name>`, `--layer-<name>` (z-index), `--layout-<name>`
 * - `--dur-<name>` (ms), `--ease-<name>`
 *
 * Set by the environment, never inline (see runtimeCss):
 * - inside `[data-quality='low']` (the shell sets it from `quality`): no panel blur, a more opaque
 *   panel.
 */
import { cssEase } from './motion'
import {
  BLUR,
  COLOR,
  DURATION,
  EASE,
  ELEVATION,
  LAYER,
  LAYOUT,
  RADIUS,
  SPACE,
  TOUCH_MIN,
  TYPE,
  TYPE_STEPS,
  type EaseName,
} from './tokens'

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
const ms = (s: number) => `${Math.round(s * 1000)}ms`

/** The variables as a plain record (also used by tests). */
export function tokenVariables(): Record<string, string> {
  const v: Record<string, string> = {}
  for (const [k, c] of Object.entries(COLOR)) v[`--color-${kebab(k)}`] = c
  v['--font'] = TYPE.family
  v['--type-numeric'] = TYPE.numeric
  for (const step of TYPE_STEPS) {
    const t = TYPE[step]
    v[`--type-${step}-size`] = `${t.size}px`
    v[`--type-${step}-line`] = String(+t.line.toFixed(4))
    v[`--type-${step}-weight`] = String(t.weight)
    v[`--type-${step}-tracking`] = `${t.tracking}em`
    v[`--type-${step}`] = `${t.weight} ${t.size}px/${+t.line.toFixed(4)} ${TYPE.family}`
  }
  for (const [k, px] of Object.entries(SPACE)) v[`--space-${k}`] = `${px}px`
  for (const [k, px] of Object.entries(RADIUS)) v[`--radius-${k}`] = `${px}px`
  v['--touch-min'] = `${TOUCH_MIN}px`
  for (const [k, s] of Object.entries(ELEVATION)) v[`--elev-${k}`] = s
  for (const [k, px] of Object.entries(BLUR)) v[`--blur-${k}`] = `${px}px`
  for (const [k, z] of Object.entries(LAYER)) v[`--layer-${k}`] = String(z)
  for (const [k, px] of Object.entries(LAYOUT)) v[`--layout-${kebab(k)}`] = `${px}px`
  for (const [k, s] of Object.entries(DURATION)) v[`--dur-${k}`] = ms(s)
  for (const k of Object.keys(EASE) as EaseName[]) v[`--ease-${kebab(k)}`] = cssEase(k)
  return v
}

/**
 * The rules that depend on the environment, as a stylesheet: they cannot be inline variables on
 * :root. Custom properties inherit, so the low-quality block works on any ancestor that carries
 * `data-quality='low'`.
 */
export function runtimeCss(): string {
  return [
    `[data-quality='low'] { --blur-panel: 0px; --blur-scrim: 0px; --color-panel: ${COLOR.panelOpaque}; }`,
  ].join('\n')
}

const STYLE_ID = 'inside-nine-design-tokens'

/**
 * Sets every token variable on `root` and adds the runtime stylesheet once. Safe to call again
 * (StrictMode runs boot effects twice).
 */
export function applyDesignTokens(root: HTMLElement = document.documentElement) {
  for (const [k, val] of Object.entries(tokenVariables())) root.style.setProperty(k, val)
  const doc = root.ownerDocument
  if (!doc.getElementById(STYLE_ID)) {
    const style = doc.createElement('style')
    style.id = STYLE_ID
    style.textContent = runtimeCss()
    doc.head.appendChild(style)
  }
}
