/**
 * How the baby is drawn at an opacity (scene.ts). Pure: the renderer passes where the opacity is,
 * where it is heading, and where the current fade began (transient animation state of its own).
 *
 * - opaque: fully there.
 * - glass: blended over a depth pre-pass, so only its nearest surface shows (held translucent,
 *   or fading between two partial opacities, e.g. a step x-raying it at 0.4 then 0.6).
 * - dissolve: an alpha-hash dissolve, only while appearing from nothing or vanishing to nothing,
 *   where glass would show the whole body at a few percent as a ghost.
 */
export type FetusOpacityMode = 'opaque' | 'glass' | 'dissolve'

/** at or above this the baby is drawn opaque */
export const OPAQUE_FROM = 0.985
/** at or below this the baby counts as not there */
export const NOTHING = 0.02
/** a fade closer than this to its target has settled */
const SETTLED = 0.015

export function fetusOpacityMode(opacity: number, target: number, fadeFrom: number): FetusOpacityMode {
  if (opacity >= OPAQUE_FROM) return 'opaque'
  if (Math.abs(opacity - target) < SETTLED) return target <= NOTHING ? 'dissolve' : 'glass'
  return fadeFrom <= NOTHING || target <= NOTHING ? 'dissolve' : 'glass'
}
