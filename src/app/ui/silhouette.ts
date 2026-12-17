/**
 * The body before the 3D model has arrived: a softly lit silhouette of the torso, drawn where the
 * body will appear. The same drawing is the first paint of index.html (before any script, injected
 * at build time by vite.config.ts) and the loading state of the shell (SceneStatus), so the page
 * never changes look until the real body fades in over it. Colours are passed in from the tokens.
 */

/** Neck, shoulders, upper arms, waist and hips, in a 200 x 300 box. */
export const SILHOUETTE_PATH =
  'M89 4 L89 26 C75 32 52 34 40 44 C30 52 28 66 29 82 L31 140 C32 150 42 151 43 141 L46 104 C51 128 55 150 52 172 C48 196 39 226 41 256 C42 272 45 286 47 296 L153 296 C155 286 158 272 159 256 C161 226 152 196 148 172 C145 150 149 128 154 104 L157 141 C158 151 168 150 169 140 L171 82 C172 66 170 52 160 44 C148 34 125 32 111 26 L111 4 Z'

export interface SilhouetteColours {
  /** the warm key light on the front of the body */
  key: string
  /** the cool rim along the outline */
  rim: string
  /** the scene background */
  bg: string
}

/** The silhouette as an SVG string (index.html) with gradient ids under `prefix`. */
export function silhouetteSvg(c: SilhouetteColours, prefix = 'fp'): string {
  return `<svg viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
<defs>
<radialGradient id="${prefix}-l" cx="0.42" cy="0.32" r="0.75"><stop offset="0" stop-color="${c.key}" stop-opacity="0.16"/><stop offset="0.6" stop-color="${c.key}" stop-opacity="0.05"/><stop offset="1" stop-color="${c.bg}" stop-opacity="0"/></radialGradient>
<linearGradient id="${prefix}-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0.75" stop-color="${c.key}" stop-opacity="1"/><stop offset="1" stop-color="${c.key}" stop-opacity="0"/></linearGradient>
<mask id="${prefix}-m"><rect width="200" height="300" fill="url(#${prefix}-f)"/></mask>
</defs>
<g mask="url(#${prefix}-m)"><path d="${SILHOUETTE_PATH}" fill="url(#${prefix}-l)" stroke="${c.rim}" stroke-opacity="0.32" stroke-width="1.2"/></g>
</svg>`
}
