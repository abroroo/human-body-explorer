/**
 * How the mother's organs move as the uterus grows: per-organ offsets as data (BUILD_PLAN 5.4).
 *
 * Each anchor is a point of the non-pregnant body with a reach (`sigma`, scene units) and the
 * offset it has at term (`term`). Its offset at any week is `term` times its `curve` at that week;
 * the curves are rows by week (key weeks plus 4 and 36, for smooth scrubbing). The displacement
 * field (field.ts) blends the anchors smoothly, pushes what is left out of the uterus, and is zero
 * along the aorta, iliac vessels and venae cavae. Illustrative, not measured (docs/decisions/B.md).
 *
 * The lower small bowel and the sigmoid make way early (`lowBowel`), because the uterus rises
 * through them from 8 weeks on.
 *
 * The visible story: diaphragm up about 4 cm (short of breath), stomach pushed up and squeezed
 * (heartburn), bladder pressed early and again at term (peeing often), bowel moved up and aside.
 */
import type { Vec3 } from '../../core/types'

export type Curve = 'upper' | 'abdomen' | 'lowBowel' | 'pelvic'

/** Fraction of each anchor's term offset, by week. */
export const CURVES: Record<number, Record<Curve, number>> = {
  4: { upper: 0, abdomen: 0, lowBowel: 0, pelvic: 0.35 },
  8: { upper: 0, abdomen: 0, lowBowel: 0.35, pelvic: 0.6 },
  12: { upper: 0, abdomen: 0.04, lowBowel: 0.7, pelvic: 0.8 },
  16: { upper: 0.04, abdomen: 0.15, lowBowel: 0.75, pelvic: 0.55 },
  20: { upper: 0.14, abdomen: 0.32, lowBowel: 0.8, pelvic: 0.45 },
  24: { upper: 0.3, abdomen: 0.5, lowBowel: 0.85, pelvic: 0.45 },
  28: { upper: 0.5, abdomen: 0.66, lowBowel: 0.9, pelvic: 0.5 },
  32: { upper: 0.72, abdomen: 0.8, lowBowel: 0.92, pelvic: 0.6 },
  36: { upper: 0.95, abdomen: 0.94, lowBowel: 1, pelvic: 0.8 },
  40: { upper: 0.88, abdomen: 1, lowBowel: 1, pelvic: 1 },
}

export interface Anchor {
  at: Vec3
  sigma: number
  term: Vec3
  curve: Curve
}

/** Named after the organ part they carry. A zero `term` pins that region in place. */
export const ANCHORS = {
  // the diaphragm domes rise about 4 cm and carry the lung bases and the top of the liver with them
  diaphragmRight: { at: [-0.55, 0.5, 0.0], sigma: 0.42, term: [0, 0.4, -0.02], curve: 'upper' },
  diaphragmLeft: { at: [0.55, 0.36, 0.0], sigma: 0.42, term: [0, 0.38, -0.02], curve: 'upper' },
  diaphragmFront: { at: [0, 0.18, 0.72], sigma: 0.38, term: [0, 0.3, 0.02], curve: 'upper' },
  lungApexRight: { at: [-0.65, 1.8, 0], sigma: 0.5, term: [0, 0, 0], curve: 'upper' },
  lungApexLeft: { at: [0.65, 1.8, 0], sigma: 0.5, term: [0, 0, 0], curve: 'upper' },
  // the heart is lifted and its apex turns out to the left
  heart: { at: [0.15, 0.95, 0.05], sigma: 0.4, term: [0.04, 0.12, 0.02], curve: 'upper' },
  heartApex: { at: [0.6, 0.5, 0.45], sigma: 0.3, term: [0.1, 0.24, 0.03], curve: 'upper' },
  // the stomach is pushed up and back
  stomachTop: { at: [0.6, 0.1, 0.1], sigma: 0.35, term: [0.02, 0.36, -0.08], curve: 'upper' },
  stomachBody: { at: [0.55, -0.45, 0.42], sigma: 0.38, term: [0.1, 0.52, -0.15], curve: 'upper' },
  liverRight: { at: [-0.65, -0.3, 0.05], sigma: 0.5, term: [0, 0.32, -0.1], curve: 'upper' },
  liverFront: { at: [-0.2, -0.75, 0.55], sigma: 0.4, term: [0, 0.44, -0.2], curve: 'upper' },
  spleen: { at: [0.8, -0.35, -0.12], sigma: 0.35, term: [0.04, 0.18, -0.04], curve: 'upper' },
  transverseColon: { at: [0, -0.95, 0.6], sigma: 0.4, term: [0, 0.52, -0.2], curve: 'upper' },
  // the bowel goes up, back and to the sides
  pancreasDuodenum: { at: [0, -0.95, 0.15], sigma: 0.4, term: [0, 0.2, -0.08], curve: 'abdomen' },
  smallBowelUpper: { at: [0.15, -1.35, 0.4], sigma: 0.45, term: [0, 0.5, -0.3], curve: 'abdomen' },
  smallBowelLower: { at: [0.05, -2.45, 0.35], sigma: 0.6, term: [0, 0.55, -0.35], curve: 'lowBowel' },
  colonRight: { at: [-0.9, -1.7, 0.1], sigma: 0.45, term: [-0.12, 0.3, -0.25], curve: 'abdomen' },
  colonLeft: { at: [0.95, -1.6, 0.0], sigma: 0.45, term: [0.12, 0.3, -0.25], curve: 'abdomen' },
  sigmoid: { at: [0.25, -2.75, -0.2], sigma: 0.35, term: [0.18, 0.1, -0.25], curve: 'lowBowel' },
  // the kidneys stay where they are
  kidneyRight: { at: [-0.65, -1.0, -0.4], sigma: 0.3, term: [0, 0, 0], curve: 'abdomen' },
  kidneyLeft: { at: [0.55, -0.85, -0.35], sigma: 0.3, term: [0, 0, 0], curve: 'abdomen' },
  // the bladder is pressed early, eased in the middle months, pressed again at term
  bladderTop: { at: [0, -3.08, -0.05], sigma: 0.25, term: [0, -0.12, 0.08], curve: 'pelvic' },
  bladderBase: { at: [0, -3.55, 0.05], sigma: 0.2, term: [0, 0, 0], curve: 'pelvic' },
  rectum: { at: [0, -3.2, -0.62], sigma: 0.3, term: [0, 0, -0.06], curve: 'pelvic' },
} satisfies Record<string, Anchor>

export type AnchorId = keyof typeof ANCHORS
export const ANCHOR_IDS = Object.keys(ANCHORS) as AnchorId[]

/**
 * Uterus clearance: everything within `outer` egg radii is pushed outward to at least `inner`
 * radii (a little gap). Above the egg's equator it goes up and to the sides rather than forward
 * (the belly wall is in front); below it (from `lowTo` down to `lowFrom`, in egg units) straight
 * out, so the bladder is pressed down rather than lifted round the uterus.
 */
export const CLEARANCE = { inner: 1.07, outer: 1.75, up: 0.35, back: 1.0, lowFrom: -0.25, lowTo: 0.15 }

/** Great vessels that never move (centerline names in data/centerlines.json, sampled every `step`). */
export const STILL_VESSELS: { line: string; from: number; to: number }[] = [
  // abdominal aorta from below the diaphragm to both iliac ends (the two lines share the trunk)
  { line: 'aortaToRightIliac', from: 0.42, to: 1 },
  { line: 'aortaToLeftIliac', from: 0.9, to: 1 },
  { line: 'ivc', from: 0, to: 1 },
  { line: 'iliacVeinRight', from: 0, to: 1 },
  { line: 'iliacVeinLeft', from: 0, to: 1 },
]
/** Displacement fades in from the vessel wall over this distance (scene units). */
export const VESSEL_MARGIN = { from: 0.02, to: 0.24, step: 0.36 }
