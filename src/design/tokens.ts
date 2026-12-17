/**
 * Design tokens: the one source of colour, type, space, radius and motion values for the DOM
 * (as CSS variables, see css.ts) and for the 3D scene (as numbers and hex strings).
 *
 * Owner after the foundation: workstream F (Feel). Token names are a contract: F may tune values,
 * but renaming or removing one is a reported change. Other workstreams never hardcode a colour,
 * duration or easing that has a token.
 */

/** Colour language. Dark, warm, calm; accents carry meaning, not decoration. */
export const COLOR = {
  /** scene and app background (deep navy, never pure black) */
  bg: '#0f1724',
  bgRaised: '#172033',
  panel: 'rgba(20, 29, 44, 0.86)',
  line: 'rgba(255, 255, 255, 0.09)',
  text: '#e8edf5',
  textMuted: '#9aa8bd',
  /** primary action, warm coral */
  accent: '#ff9a7a',
  /** information, cool blue */
  accentCool: '#7fc4ff',
  /** the baby and everything it builds (spec diagram: baby) */
  baby: '#e8743b',
  babySoft: '#fdebe4',
  /** the placenta gate (spec diagram: gate) */
  gate: '#2b6fd6',
  gateSoft: '#e3eefb',
  /** maternal blood, oxygen-rich and oxygen-poor (as in the circulation tour) */
  bloodRich: '#ff4436',
  bloodPoor: '#8e2449',
  /** the urgent red-flag message: the only place a strong warm red is allowed in the UI */
  urgent: '#ff6b5e',
  /** lights of the 3D scene */
  keyLight: '#fff6ec',
  rimLight: '#cfe0ff',
  fillLight: '#ffe2d6',
} as const

/** Type scale (px, line height, weight). System font stack: no font is downloaded (privacy, speed). */
export const TYPE = {
  family: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, system-ui, sans-serif",
  caption: { size: 13, line: 1.4, weight: 500 },
  body: { size: 15, line: 1.45, weight: 400 },
  lead: { size: 17, line: 1.4, weight: 400 },
  title: { size: 22, line: 1.25, weight: 600 },
  display: { size: 34, line: 1.1, weight: 600 },
  /** week numbers and other counters use tabular figures */
  numeric: 'tabular-nums',
} as const

/** Spacing steps (px). */
export const SPACE = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, huge: 48 } as const

export const RADIUS = { sm: 8, md: 14, lg: 22, pill: 999 } as const

/** Smallest touch target (px), per platform guidelines. */
export const TOUCH_MIN = 44

/**
 * Durations (seconds). Pick by distance travelled and importance; nothing in the UI is linear.
 * instant: state flips (pressed); quick: small UI changes; base: panels and cards; gentle: emphasis
 * and fades of the scene; scene: camera flights.
 */
export const DURATION = { instant: 0.1, quick: 0.2, base: 0.32, gentle: 0.6, scene: 1.2 } as const

/** Cubic-bezier control points. standard: most movement; enter: things arriving; exit: leaving; inOut: camera. */
export const EASE = {
  standard: [0.2, 0, 0, 1],
  enter: [0, 0, 0, 1],
  exit: [0.3, 0, 1, 1],
  inOut: [0.65, 0, 0.35, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>

export type EaseName = keyof typeof EASE

/** Delay between items that appear in sequence (seconds). */
export const STAGGER = 0.04

/** Frame budget (ms) behind the 60 fps craft rule, and the slow-frame level that lowers quality. */
export const FRAME = { budgetMs: 16.7, slowMs: 22 } as const
