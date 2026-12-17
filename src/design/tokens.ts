/**
 * Design tokens: the one source of colour, type, space, radius, elevation and motion values for the
 * DOM (as CSS variables, see css.ts) and for the 3D scene (as numbers and hex strings). Every value
 * here was chosen against the craft bar (docs/BUILD_PLAN.md section 6) and is checked by tests:
 * text colours meet WCAG AA on every surface they are allowed on and type lands on whole pixels
 * (tokens.test.ts); the curves are calm, with no jump at the start and no overshoot, and exits are
 * faster than entrances (design.test.ts). See them live in Showcase.tsx; review with
 * CRAFT_REVIEW.md.
 *
 * Owner: workstream F (Feel). Token names are a contract: F may tune values and add names, but
 * renaming or removing one is a reported change. Other workstreams never hardcode a colour,
 * duration or easing that has a token. Reasons for the values: docs/decisions/F.md.
 */

/**
 * Colour language. Dark, warm, calm: a deep navy night (never pure black), soft warm light, accents
 * that carry meaning, not decoration. Contrast ratios in the comments are WCAG 2 ratios; "worst
 * case" is the panel composited over pure white, a brighter backdrop than the scene ever shows.
 *
 * Text roles (AA, 4.5 : 1, on bg, bgRaised and the panel in the worst case): text, textMuted,
 * accent, accentCool, urgent, babySoft, gateSoft; onAccent on an accent fill. Everything else is a
 * surface, a fill, a line or a scene colour, and is never used for text.
 */
export const COLOR = {
  /** scene and app background, deep navy (text 15.3 : 1) */
  bg: '#0f1724',
  /** bottom of the background gradient and the loading vignette; still not black */
  bgDeep: '#0a111c',
  /**
   * solid raised surface: sheets, settings rows, the plate tray. One clear step above bg (1.25 : 1,
   * like a dark-mode secondary surface), so a sheet separates by its colour, not only its border.
   */
  bgRaised: '#1e2a40',
  /**
   * translucent panel over the 3D scene, always with `--backdrop-panel` (blur, desaturate, dim) so
   * a warm, bright scene behind it cannot turn it grey-brown: it stays navy (text 11.6 : 1 worst case)
   */
  panel: 'rgba(15, 23, 38, 0.9)',
  /** the panel on the low-quality path, where the blur is switched off */
  panelOpaque: 'rgba(15, 23, 38, 0.97)',
  /** gradient scrim behind text placed straight on the scene, at its densest (text 10.7 : 1 worst case) */
  scrim: 'rgba(8, 13, 22, 0.84)',
  /** hairlines and dividers */
  line: 'rgba(255, 255, 255, 0.09)',
  /** borders that identify a control (outlined buttons, the drag track) */
  lineStrong: 'rgba(255, 255, 255, 0.18)',
  /** quiet control fill (segmented controls, secondary buttons) */
  fill: 'rgba(255, 255, 255, 0.06)',
  /** pressed or selected control fill */
  fillStrong: 'rgba(255, 255, 255, 0.12)',
  /** primary text, a soft off-white (15.3 : 1 on bg) */
  text: '#e8edf5',
  /** secondary text: hints, sources, units (8.2 : 1 on bg, 5.7 : 1 worst case, on the scrim) */
  textMuted: '#a3b0c4',
  /** primary action, a warm apricot; also the quiet "new" dot (9.7 : 1 on bg) */
  accent: '#ffaa80',
  /** tint behind a selected item or around the "new" dot */
  accentSoft: 'rgba(255, 170, 128, 0.16)',
  /** text and icons on an accent fill: a warm near-black (9.8 : 1) */
  onAccent: '#1d130e',
  /** information, cool blue (9.6 : 1 on bg) */
  accentCool: '#7fc4ff',
  /** keyboard focus ring, drawn with a 2 px offset so it sits on bg (13.1 : 1) */
  focus: '#bfe0ff',
  /** the baby and everything it builds (spec diagram: baby); scene glow and fills */
  baby: '#e8743b',
  /** text and highlights for the baby on dark surfaces (15.6 : 1 on bg) */
  babySoft: '#fdebe4',
  /** the placenta gate (spec diagram: gate); scene and fills only, too dark for text */
  gate: '#2b6fd6',
  /** text and highlights for the gate on dark surfaces (15.3 : 1 on bg) */
  gateSoft: '#e3eefb',
  /** maternal blood, oxygen-rich and oxygen-poor (as in the circulation tour); scene only */
  bloodRich: '#ff4436',
  bloodPoor: '#8e2449',
  /**
   * The red-flag message ("contact your midwife or doctor now"): the only warm red allowed in the
   * UI, redder than the accent so the two never read alike (7.0 : 1 on bg, 4.9 : 1 worst case, on the scrim).
   */
  urgent: '#ff786b',
  /** tint behind the red-flag message */
  urgentSoft: 'rgba(255, 120, 107, 0.14)',
  /** lights of the 3D scene: warm key, cool rim, soft warm fill */
  keyLight: '#fff6ec',
  rimLight: '#cfe0ff',
  fillLight: '#ffe2d6',
} as const

export type ColorName = keyof typeof COLOR

/** The colours that may carry text, and the surfaces they are checked against (design.test.ts). */
export const TEXT_COLORS = ['text', 'textMuted', 'accent', 'accentCool', 'urgent', 'babySoft', 'gateSoft'] as const
export const TEXT_SURFACES = ['bg', 'bgRaised', 'panel', 'panelOpaque', 'scrim'] as const

/**
 * Type scale (px, unitless line height, weight, tracking in em). It is Apple's default Dynamic
 * Type scale (footnote, subheadline, body, title 2, large title), which reads well at phone sizes
 * in both Latin and Cyrillic. System font stack: no font is downloaded (privacy, speed, L-013);
 * every face in it carries Cyrillic (SF Pro, Segoe UI, Roboto, Noto Sans, Helvetica Neue, Arial).
 *
 * caption: sources, units, small labels (never a sentence the user must read on the scene);
 * body: running text in panels; lead: journey captions and card sentences on phones (craft bar);
 * title: card and screen titles; display: the week number and one-word headings only, because a
 * long Russian word at 34 px does not fit a 390 px screen.
 * Line heights are written as line / size so every baseline lands on a whole pixel; the leading is
 * generous enough for Cyrillic capitals with marks (Й, Ё) and descenders (Д, Ц, Щ, р, у).
 */
export const TYPE = {
  family:
    "-apple-system, BlinkMacSystemFont, 'Segoe UI Variable Text', 'Segoe UI', Roboto, 'Noto Sans', 'Helvetica Neue', Arial, system-ui, sans-serif",
  caption: { size: 13, line: 18 / 13, weight: 500, tracking: 0.01 },
  body: { size: 15, line: 22 / 15, weight: 400, tracking: 0 },
  lead: { size: 17, line: 24 / 17, weight: 400, tracking: 0 },
  title: { size: 22, line: 28 / 22, weight: 600, tracking: -0.01 },
  display: { size: 34, line: 40 / 34, weight: 600, tracking: -0.02 },
  /** week numbers and other counters use tabular figures */
  numeric: 'tabular-nums',
} as const

export type TypeStep = 'caption' | 'body' | 'lead' | 'title' | 'display'
export const TYPE_STEPS: readonly TypeStep[] = ['caption', 'body', 'lead', 'title', 'display']

/** Spacing steps (px), on a 4 px grid. */
export const SPACE = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, huge: 48 } as const

/** Corner radii (px). sm: chips and small buttons; md: buttons and cards; lg: panels; xl: sheets. */
export const RADIUS = { xs: 4, sm: 8, md: 14, lg: 22, xl: 28, pill: 999 } as const

/** Smallest touch target (px), per platform guidelines. */
export const TOUCH_MIN = 44

/**
 * Elevation as box shadows. On a dark navy UI, height reads from a softer, larger shadow plus a
 * faint top highlight (light catching the edge of the glass), not from a darker shadow alone.
 * raised: buttons and chips; floating: panels, cards and the journey bar; modal: sheets and dialogs.
 */
export const ELEVATION = {
  flat: 'none',
  raised: '0 1px 2px rgba(3, 7, 14, 0.36), 0 2px 8px rgba(3, 7, 14, 0.24)',
  floating:
    'inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 2px 6px rgba(3, 7, 14, 0.3), 0 10px 28px rgba(3, 7, 14, 0.36)',
  modal:
    'inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 4px 12px rgba(3, 7, 14, 0.32), 0 22px 56px rgba(3, 7, 14, 0.5)',
} as const

/** Background blur (px) behind translucent panels; 0 on the low-quality path (css.ts). */
export const BLUR = { panel: 18, scrim: 6 } as const

/**
 * What the panel does to the scene behind it besides blurring: it takes out most of the colour and
 * some of the light, so the navy of the panel wins over a warm, brightly lit organ instead of
 * mixing with it into grey-brown. Published as `--backdrop-panel` and `--backdrop-scrim`
 * (`backdrop-filter: var(--backdrop-panel)`); `none` on the low-quality path.
 */
export const BACKDROP = { saturate: 0.4, brightness: 0.6 } as const

/**
 * Stacking order (z-index) of the DOM above the canvas. Higher layers always cover lower ones, so
 * overlays from different workstreams never fight.
 */
export const LAYER = { scene: 0, labels: 10, hotspots: 20, chrome: 30, sheet: 40, overlay: 50, dialog: 60, toast: 70 } as const

/**
 * Layout: designed at 390 × 844 first, then scaled up. gutter: side margin of every screen;
 * readable: widest text column; sheet: widest card or sheet on large screens.
 * Breakpoints are min-widths (px).
 */
export const LAYOUT = { designWidth: 390, designHeight: 844, gutter: 20, readable: 520, sheet: 560, tablet: 600, desktop: 1024 } as const

/**
 * Durations (seconds). Pick by distance travelled and importance; nothing in the UI is linear.
 * instant: state flips (pressed); quick: controls; base: panels and cards; gentle: emphasis and fades
 * of the scene; scene: camera flights; crossfade: what a camera flight becomes under reduced
 * motion; breath: the period of a slow idle loop (the "new" dot), never under reduced motion.
 * Leaving takes EXIT_RATIO of the entering time (exitDuration() in motion.ts).
 */
export const DURATION = { instant: 0.1, quick: 0.2, base: 0.36, gentle: 0.6, scene: 1.2, crossfade: 0.2, breath: 4.8 } as const

export type DurationName = keyof typeof DURATION

/** Things leave faster than they came: exit duration = entering duration × EXIT_RATIO. */
export const EXIT_RATIO = 0.7

/**
 * Cubic-bezier control points, chosen for calm: every curve starts gently (no jump), never
 * overshoots and settles with a long soft tail. Peak speed is given relative to linear motion.
 * standard (peak 2.9×): most movement; enter (starts at 1.9×, lands softly): things arriving;
 * exit (accelerates away, ends at 1.4×): things leaving; inOut (peak 2.3× a third of the way,
 * long landing): camera flights; breathe (symmetric sine, peak 1.6×): slow loops and scene
 * crossfades.
 */
export const EASE = {
  standard: [0.28, 0.12, 0.12, 1],
  enter: [0.22, 0.4, 0.25, 1],
  exit: [0.3, 0, 1, 1],
  inOut: [0.4, 0.05, 0.3, 1],
  breathe: [0.37, 0, 0.63, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>

export type EaseName = keyof typeof EASE

/** Delay between items that appear in sequence (seconds), and the most a whole sequence may take. */
export const STAGGER = 0.05
export const STAGGER_MAX = 0.3

/**
 * Rates (1/s) for damp() in motion.ts: how fast a value follows its target, independent of frame
 * rate. follow: a value under the finger (a 55 ms lag smooths jitter without feeling late);
 * settle: a drag release coming to rest (about 0.45 s); camera: camera smoothing; drift: slow
 * ambient movement.
 */
export const DAMPING = { follow: 18, settle: 7, camera: 3.5, drift: 1.2 } as const

/**
 * Soft detents of the week drag (weeks). Within `radius` of a key week the drag slows to `hold` of
 * the finger's speed and the week is pulled towards the key week; a release inside `radius` settles
 * on it. See detents.ts.
 */
export const DETENT = { radius: 0.6, hold: 0.25 } as const

/**
 * What prefers-reduced-motion changes (craft bar): camera flights become crossfades of
 * DURATION.crossfade, travel distances are zero (css: --motion-scale), particles slower and fewer.
 */
export const REDUCED_MOTION = { particleSpeed: 0.6, particleCount: 0.6 } as const

/** What quality 'low' changes (craft bar): device pixel ratio, particle counts, the panel blur. */
export const LOW_QUALITY = { dpr: 1, particleCount: 0.5 } as const

/** Frame budget (ms) behind the 60 fps craft rule, and the slow-frame level that lowers quality. */
export const FRAME = { budgetMs: 16.7, slowMs: 22 } as const
