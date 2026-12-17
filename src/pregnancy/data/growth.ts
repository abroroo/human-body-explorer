/**
 * Growth by week: the uterus, the placenta, the early sac and where the baby lies. Pure data, read
 * through monotone cubic interpolation (math.ts weekTable), so adding or moving a row needs no code.
 *
 * Units: scene units (1 = 10 cm), +Y up, +Z the mother's front, +X the mother's left.
 * Landmarks of this model used to place the uterus (see docs/decisions/B.md, B-003):
 *   pubic symphysis top ~ y -3.15 · navel ~ y -1.72 · xiphoid ~ y -0.05
 *   aorta and vena cava lie at z 0.07 to 0.22 in front of the spine: the uterus stays in front of them.
 * Every number here is an illustrative approximation, not a measurement (listed in the PR).
 */

/**
 * The uterus is an egg: two half-ellipsoids glued at the equator (`rTop` up to the fundus, `rBot`
 * down to the cervix, which is longer, so it tapers), `rx` wide and `rz` deep, its long axis tilted
 * forward by `tilt` degrees, and its lower half bent back by `bend` toward the sacrum.
 * `fundusY` is the top of the uterus; the centre is derived from it. `cz` is the centre's depth.
 * `wall` is the muscle wall thickness used to keep the baby and placenta inside.
 */
export const UTERUS_ROWS: Record<number, { fundusY: number; cz: number; tilt: number; rTop: number; rBot: number; rx: number; rz: number; bend: number; wall: number }> = {
  // non-pregnant size, lying forward over the bladder (anteverted)
  4: { fundusY: -2.95, cz: -0.06, tilt: 62, rTop: 0.34, rBot: 0.42, rx: 0.27, rz: 0.2, bend: 0.04, wall: 0.07 },
  8: { fundusY: -2.84, cz: 0.04, tilt: 52, rTop: 0.43, rBot: 0.52, rx: 0.39, rz: 0.32, bend: 0.06, wall: 0.07 },
  // fundus just above the pubic bone
  12: { fundusY: -2.7, cz: 0.2, tilt: 40, rTop: 0.53, rBot: 0.63, rx: 0.5, rz: 0.39, bend: 0.1, wall: 0.07 },
  // halfway from the pubic bone to the navel
  16: { fundusY: -2.4, cz: 0.48, tilt: 28, rTop: 0.65, rBot: 0.78, rx: 0.62, rz: 0.43, bend: 0.16, wall: 0.065 },
  // at the navel
  20: { fundusY: -1.72, cz: 0.74, tilt: 20, rTop: 0.82, rBot: 0.97, rx: 0.75, rz: 0.52, bend: 0.22, wall: 0.06 },
  24: { fundusY: -1.34, cz: 0.86, tilt: 16, rTop: 0.98, rBot: 1.13, rx: 0.87, rz: 0.6, bend: 0.27, wall: 0.055 },
  28: { fundusY: -0.97, cz: 0.95, tilt: 14, rTop: 1.12, rBot: 1.28, rx: 0.98, rz: 0.7, bend: 0.32, wall: 0.05 },
  32: { fundusY: -0.58, cz: 1.04, tilt: 13, rTop: 1.25, rBot: 1.43, rx: 1.07, rz: 0.8, bend: 0.37, wall: 0.045 },
  // at the xiphoid (tip of the breastbone)
  36: { fundusY: -0.1, cz: 1.12, tilt: 12, rTop: 1.37, rBot: 1.56, rx: 1.15, rz: 0.88, bend: 0.42, wall: 0.04 },
  // the baby has settled lower into the pelvis
  40: { fundusY: -0.36, cz: 1.17, tilt: 17, rTop: 1.39, rBot: 1.58, rx: 1.2, rz: 0.92, bend: 0.45, wall: 0.04 },
}

/**
 * The placenta, a lens on the inner wall. `radius` is half its width (scene units), `thickness` at
 * its centre. It sits at PLACENTA_SITE, a direction in the uterus's own frame: high on the back wall.
 */
export const PLACENTA_ROWS: Record<number, { radius: number; thickness: number }> = {
  4: { radius: 0.04, thickness: 0.015 },
  8: { radius: 0.15, thickness: 0.05 },
  12: { radius: 0.3, thickness: 0.09 },
  16: { radius: 0.45, thickness: 0.12 },
  20: { radius: 0.6, thickness: 0.15 },
  24: { radius: 0.72, thickness: 0.18 },
  28: { radius: 0.82, thickness: 0.2 },
  32: { radius: 0.92, thickness: 0.22 },
  36: { radius: 0.93, thickness: 0.23 },
  40: { radius: 0.96, thickness: 0.24 },
}

/** Direction of the placenta's centre in the uterus frame (x left, y up, z front): the back wall, a little high and left. */
export const PLACENTA_SITE: [number, number, number] = [0.16, 0.3, -0.94]

/**
 * The early sac (amnion) around the embryo: a bubble until it fills the cavity at about 14 weeks.
 * `r` in scene units; `fade` 0 = gone (it has become the inner lining of the uterus).
 */
export const SAC_ROWS: Record<number, { r: number; fade: number; y: number }> = {
  4: { r: 0.05, fade: 1, y: 0.25 },
  8: { r: 0.2, fade: 1, y: 0.2 },
  10: { r: 0.3, fade: 0.9, y: 0.15 },
  12: { r: 0.42, fade: 0.55, y: 0.08 },
  14: { r: 0.55, fade: 0, y: 0.0 },
  40: { r: 0.55, fade: 0, y: 0.0 },
}

/**
 * The baby's size comes from the content (WEEKS[k].size, workstream E, NHS lengths). Two drawing
 * choices of ours turn it into the drawn crown-rump length:
 * - CRL_PER_CROWN_HEEL: where the content gives head-to-heel, the head-to-bottom part of it.
 * - FETUS_FIT_ROWS: the drawn baby is this fraction of that length, so the curled body fits the
 *   drawn uterus (the layout calls the length "stylised, not a claim").
 * Before week 8 the week-8 size is scaled down along EARLY_GROWTH (fraction of the week-8 length).
 */
export const CRL_PER_CROWN_HEEL = 0.68
export const FETUS_FIT_ROWS: Record<number, { fit: number }> = {
  8: { fit: 1 },
  12: { fit: 0.97 },
  16: { fit: 0.85 },
  20: { fit: 0.8 },
  24: { fit: 0.81 },
  28: { fit: 0.8 },
  32: { fit: 0.79 },
  40: { fit: 0.75 },
}
export const EARLY_GROWTH: Record<number, { k: number }> = {
  4: { k: 0.06 },
  5: { k: 0.18 },
  6: { k: 0.36 },
  7: { k: 0.62 },
  8: { k: 1 },
}

/**
 * How the baby lies in the uterus. `ox, oy, oz`: where the middle of its body sits, as a fraction
 * of the uterus radii from the uterus centre. It lies along the uterus's long axis; `spin` turns
 * it further in the plane we see (degrees), `lean` tips it forward or back. Its frame is +Y head,
 * +Z belly, +X its left.
 */
export const FETUS_POSE_ROWS: Record<number, { ox: number; oy: number; oz: number; spin: number; lean: number }> = {
  4: { ox: 0, oy: 0.3, oz: 0.05, spin: -10, lean: 0 },
  8: { ox: 0, oy: 0.24, oz: 0.05, spin: -10, lean: 0 },
  12: { ox: 0, oy: 0.08, oz: 0.04, spin: -6, lean: 0 },
  16: { ox: 0, oy: 0.0, oz: 0.03, spin: -4, lean: 0 },
  20: { ox: 0, oy: -0.02, oz: 0.02, spin: -2, lean: 0 },
  24: { ox: 0, oy: -0.03, oz: 0.02, spin: 0, lean: 0 },
  28: { ox: 0, oy: -0.03, oz: -0.01, spin: 0, lean: 0 },
  32: { ox: 0, oy: -0.03, oz: -0.03, spin: 0, lean: 0 },
  36: { ox: 0, oy: -0.04, oz: -0.03, spin: 0, lean: 0 },
  40: { ox: 0, oy: -0.06, oz: -0.03, spin: 0, lean: 0 },
}

/**
 * Turning head down. Early on the baby floats head up, facing the mother's left; it turns over
 * (a cartwheel seen from the front) to lie head down facing her right, finishing at the week the
 * content gives for "most babies are head down" (SCENE_FACTS.headDown.fromWeek, workstream E).
 * `weeks` is how long the drawn turn takes (ours). The baby lies on its side (yaw 90): its
 * narrowest dimension across the uterus's shallowest one, its profile toward the viewer.
 */
export const HEAD_DOWN_TURN = { weeks: 6, yawUp: 90, yawDown: 90 }

/** Uterine artery lumen radius (scene units, drawn a little thick so it reads; never under 0.008) and coil amplitude. */
export const ARTERY_ROWS: Record<number, { r: number; coil: number }> = {
  4: { r: 0.012, coil: 0.035 },
  12: { r: 0.016, coil: 0.032 },
  20: { r: 0.021, coil: 0.025 },
  28: { r: 0.025, coil: 0.018 },
  40: { r: 0.029, coil: 0.012 },
}

/** Umbilical cord radius (scene units, stylised; never under 0.008 so particles stay inside) and its slack. */
export const CORD_ROWS: Record<number, { r: number; slack: number }> = {
  4: { r: 0.009, slack: 0.2 },
  8: { r: 0.018, slack: 0.25 },
  12: { r: 0.03, slack: 0.4 },
  20: { r: 0.045, slack: 0.55 },
  28: { r: 0.055, slack: 0.6 },
  40: { r: 0.065, slack: 0.6 },
}
