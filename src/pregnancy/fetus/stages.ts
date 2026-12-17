/**
 * The baby at the eight key weeks, as data. Every stage is drawn from the same parameters (the
 * skeleton in skeleton.ts turns them into soft primitives, the mesher wraps one shared mesh around
 * them), so a new key week is a new row here and nothing else.
 *
 * Lengths are fractions of the crown-rump length (the skeleton rescales each stage so that
 * crown-to-rump is exactly 1); angles are degrees. Proportions follow the familiar course of
 * fetal growth (a large head early, limbs catching up, fat filling out late), stylised and soft:
 * no face detail beyond a small nose and closed eyes. Approximations, listed in the PR.
 */
import type { KeyWeek } from '../../shared/types'

export interface ArmPose {
  /** shoulder: forward flexion and sideways abduction */
  flex: number
  abd: number
  /** elbow bend */
  elbow: number
  /** wrist bend */
  wrist: number
  /** rotation of the whole arm about its own axis */
  twist: number
}

export interface LegPose {
  flex: number
  abd: number
  knee: number
  /** foot angle to the shin (90 = at right angles) */
  ankle: number
  twist: number
}

export interface FetusStage {
  /** `flex` bows the head on the neck (positive) or lifts it (negative), on top of the spine's curl */
  head: { r: number; long: number; wide: number; flex: number; turn: number }
  /** the lower face (cheeks and jaw) as a soft mass on the head, in head radii */
  face: { r: number; fwd: number; down: number }
  /** nose bump, in head radii (0 = none) */
  nose: number
  neck: { len: number; r: number }
  /** rump to neck base, and how much it curls forward (C shape) */
  spine: { len: number; curl: number }
  /** half width, half height, half depth */
  chest: [number, number, number]
  belly: [number, number, number]
  rump: [number, number, number]
  arm: { upper: number; fore: number; r: number; wristR: number; hand: [number, number, number]; L: ArmPose; R: ArmPose }
  leg: { thigh: number; shin: number; r: number; ankleR: number; foot: [number, number, number]; L: LegPose; R: LegPose }
  /** soft blend between parts (fraction of the length) */
  blend: number
  /** look: inner glow, how see-through the skin reads, warmth of the skin tone (0 rosy, 1 peach), closed-eye lines (0 none) */
  look: { glow: number; translucency: number; tone: number; lids: number }
}

export const FETUS_STAGES: Record<KeyWeek, FetusStage> = {
  // the end of the embryo: a big head bowed over a rounded heart and liver, short paddle limbs
  8: {
    head: { r: 0.25, long: 1.1, wide: 0.95, flex: -22, turn: 0 },
    face: { r: 0.40, fwd: 0.74, down: 0.52 },
    nose: 0,
    neck: { len: 0.03, r: 0.13 },
    spine: { len: 0.52, curl: 135 },
    chest: [0.13, 0.12, 0.16],
    belly: [0.14, 0.13, 0.18],
    rump: [0.1, 0.1, 0.1],
    arm: { upper: 0.1, fore: 0.085, r: 0.045, wristR: 0.036, hand: [0.055, 0.043, 0.031], L: { flex: 50, abd: 18, elbow: 60, wrist: 10, twist: 0 }, R: { flex: 45, abd: 22, elbow: 55, wrist: 10, twist: 0 } },
    leg: { thigh: 0.08, shin: 0.075, r: 0.045, ankleR: 0.036, foot: [0.045, 0.055, 0.025], L: { flex: 50, abd: 22, knee: 50, ankle: 70, twist: 0 }, R: { flex: 45, abd: 26, knee: 45, ankle: 70, twist: 0 } },
    blend: 0.075,
    look: { glow: 1, translucency: 1, tone: 0, lids: 0 },
  },
  // a recognisable baby: head about half the length, still very slim
  12: {
    head: { r: 0.21, long: 1.12, wide: 0.92, flex: -14, turn: 0 },
    face: { r: 0.45, fwd: 0.74, down: 0.52 },
    nose: 0.17,
    neck: { len: 0.03, r: 0.1 },
    spine: { len: 0.52, curl: 100 },
    chest: [0.13, 0.12, 0.125],
    belly: [0.13, 0.14, 0.14],
    rump: [0.11, 0.095, 0.105],
    arm: { upper: 0.15, fore: 0.13, r: 0.042, wristR: 0.032, hand: [0.055, 0.060, 0.033], L: { flex: 55, abd: 8, elbow: 100, wrist: 20, twist: 10 }, R: { flex: 38, abd: 10, elbow: 85, wrist: 15, twist: 5 } },
    leg: { thigh: 0.14, shin: 0.13, r: 0.046, ankleR: 0.033, foot: [0.045, 0.08, 0.03], L: { flex: 85, abd: 8, knee: 100, ankle: 80, twist: 0 }, R: { flex: 78, abd: 11, knee: 95, ankle: 80, twist: 0 } },
    blend: 0.07,
    look: { glow: 0.8, translucency: 0.8, tone: 0.2, lids: 1 },
  },
  16: {
    head: { r: 0.18, long: 1.14, wide: 0.92, flex: -12, turn: 4 },
    face: { r: 0.47, fwd: 0.74, down: 0.52 },
    nose: 0.17,
    neck: { len: 0.035, r: 0.09 },
    spine: { len: 0.56, curl: 88 },
    chest: [0.125, 0.12, 0.115],
    belly: [0.12, 0.14, 0.125],
    rump: [0.11, 0.095, 0.1],
    arm: { upper: 0.18, fore: 0.16, r: 0.045, wristR: 0.032, hand: [0.055, 0.068, 0.033], L: { flex: 58, abd: 7, elbow: 108, wrist: 25, twist: 12 }, R: { flex: 40, abd: 9, elbow: 90, wrist: 18, twist: 6 } },
    leg: { thigh: 0.19, shin: 0.18, r: 0.052, ankleR: 0.034, foot: [0.05, 0.1, 0.032], L: { flex: 98, abd: 7, knee: 118, ankle: 80, twist: 0 }, R: { flex: 90, abd: 10, knee: 112, ankle: 80, twist: 0 } },
    blend: 0.068,
    look: { glow: 0.65, translucency: 0.65, tone: 0.4, lids: 1 },
  },
  // long and lean: legs now longer than arms
  20: {
    head: { r: 0.165, long: 1.15, wide: 0.92, flex: -10, turn: 6 },
    face: { r: 0.47, fwd: 0.74, down: 0.52 },
    nose: 0.17,
    neck: { len: 0.035, r: 0.088 },
    spine: { len: 0.58, curl: 80 },
    chest: [0.125, 0.12, 0.11],
    belly: [0.12, 0.14, 0.12],
    rump: [0.11, 0.095, 0.1],
    arm: { upper: 0.19, fore: 0.17, r: 0.048, wristR: 0.033, hand: [0.056, 0.072, 0.033], L: { flex: 60, abd: 7, elbow: 112, wrist: 25, twist: 12 }, R: { flex: 42, abd: 9, elbow: 92, wrist: 18, twist: 6 } },
    leg: { thigh: 0.21, shin: 0.2, r: 0.056, ankleR: 0.035, foot: [0.052, 0.11, 0.034], L: { flex: 106, abd: 6, knee: 126, ankle: 80, twist: 0 }, R: { flex: 98, abd: 9, knee: 120, ankle: 80, twist: 0 } },
    blend: 0.068,
    look: { glow: 0.55, translucency: 0.55, tone: 0.55, lids: 1 },
  },
  24: {
    head: { r: 0.158, long: 1.15, wide: 0.92, flex: -10, turn: 6 },
    face: { r: 0.49, fwd: 0.74, down: 0.52 },
    nose: 0.17,
    neck: { len: 0.035, r: 0.09 },
    spine: { len: 0.59, curl: 78 },
    chest: [0.13, 0.122, 0.115],
    belly: [0.125, 0.14, 0.125],
    rump: [0.115, 0.098, 0.105],
    arm: { upper: 0.195, fore: 0.175, r: 0.053, wristR: 0.036, hand: [0.058, 0.072, 0.035], L: { flex: 60, abd: 7, elbow: 114, wrist: 25, twist: 12 }, R: { flex: 42, abd: 9, elbow: 94, wrist: 18, twist: 6 } },
    leg: { thigh: 0.22, shin: 0.205, r: 0.062, ankleR: 0.037, foot: [0.054, 0.11, 0.036], L: { flex: 108, abd: 6, knee: 128, ankle: 80, twist: 0 }, R: { flex: 100, abd: 9, knee: 122, ankle: 80, twist: 0 } },
    blend: 0.072,
    look: { glow: 0.45, translucency: 0.45, tone: 0.65, lids: 1 },
  },
  // filling out
  28: {
    head: { r: 0.152, long: 1.14, wide: 0.93, flex: -8, turn: 6 },
    face: { r: 0.51, fwd: 0.74, down: 0.52 },
    nose: 0.17,
    neck: { len: 0.032, r: 0.095 },
    spine: { len: 0.6, curl: 78 },
    chest: [0.14, 0.126, 0.125],
    belly: [0.135, 0.145, 0.135],
    rump: [0.12, 0.1, 0.11],
    arm: { upper: 0.195, fore: 0.175, r: 0.059, wristR: 0.04, hand: [0.060, 0.072, 0.037], L: { flex: 60, abd: 7, elbow: 116, wrist: 25, twist: 12 }, R: { flex: 44, abd: 9, elbow: 96, wrist: 18, twist: 6 } },
    leg: { thigh: 0.225, shin: 0.205, r: 0.07, ankleR: 0.04, foot: [0.056, 0.11, 0.038], L: { flex: 110, abd: 6, knee: 130, ankle: 80, twist: 0 }, R: { flex: 103, abd: 9, knee: 125, ankle: 80, twist: 0 } },
    blend: 0.078,
    look: { glow: 0.38, translucency: 0.38, tone: 0.75, lids: 1 },
  },
  32: {
    head: { r: 0.147, long: 1.13, wide: 0.94, flex: -8, turn: 6 },
    face: { r: 0.52, fwd: 0.74, down: 0.52 },
    nose: 0.17,
    neck: { len: 0.03, r: 0.1 },
    spine: { len: 0.6, curl: 82 },
    chest: [0.15, 0.132, 0.135],
    belly: [0.145, 0.15, 0.145],
    rump: [0.125, 0.105, 0.115],
    arm: { upper: 0.195, fore: 0.175, r: 0.066, wristR: 0.044, hand: [0.062, 0.072, 0.040], L: { flex: 60, abd: 7, elbow: 118, wrist: 25, twist: 12 }, R: { flex: 45, abd: 9, elbow: 98, wrist: 18, twist: 6 } },
    leg: { thigh: 0.225, shin: 0.205, r: 0.077, ankleR: 0.044, foot: [0.058, 0.11, 0.04], L: { flex: 113, abd: 6, knee: 132, ankle: 80, twist: 0 }, R: { flex: 106, abd: 9, knee: 127, ankle: 80, twist: 0 } },
    blend: 0.084,
    look: { glow: 0.32, translucency: 0.32, tone: 0.85, lids: 1 },
  },
  // ready to be born: round and full, curled snugly
  40: {
    head: { r: 0.142, long: 1.12, wide: 0.95, flex: -6, turn: 6 },
    face: { r: 0.53, fwd: 0.74, down: 0.52 },
    nose: 0.17,
    neck: { len: 0.028, r: 0.105 },
    spine: { len: 0.6, curl: 88 },
    chest: [0.16, 0.138, 0.145],
    belly: [0.155, 0.155, 0.155],
    rump: [0.13, 0.11, 0.12],
    arm: { upper: 0.19, fore: 0.17, r: 0.073, wristR: 0.048, hand: [0.064, 0.071, 0.043], L: { flex: 60, abd: 7, elbow: 120, wrist: 25, twist: 12 }, R: { flex: 46, abd: 9, elbow: 100, wrist: 18, twist: 6 } },
    leg: { thigh: 0.22, shin: 0.2, r: 0.084, ankleR: 0.048, foot: [0.06, 0.108, 0.042], L: { flex: 116, abd: 6, knee: 135, ankle: 80, twist: 0 }, R: { flex: 109, abd: 9, knee: 130, ankle: 80, twist: 0 } },
    blend: 0.09,
    look: { glow: 0.28, translucency: 0.28, tone: 1, lids: 1 },
  },
}

/**
 * The pose the shared mesh is built in: arms and legs held away from the body so every surface
 * exists once; each stage then bends it into place. Proportions are a middle stage's.
 */
export const TEMPLATE_STAGE: FetusStage = {
  ...FETUS_STAGES[20],
  head: { ...FETUS_STAGES[20].head, r: 0.175, flex: 12, turn: 0 },
  nose: 0.17,
  neck: { len: 0.075, r: 0.085 },
  spine: { len: 0.58, curl: 50 },
  arm: {
    ...FETUS_STAGES[20].arm,
    r: 0.05,
    L: { flex: 40, abd: 42, elbow: 60, wrist: 10, twist: 0 },
    R: { flex: 40, abd: 42, elbow: 60, wrist: 10, twist: 0 },
  },
  leg: {
    ...FETUS_STAGES[20].leg,
    r: 0.055,
    L: { flex: 60, abd: 24, knee: 65, ankle: 80, twist: 0 },
    R: { flex: 60, abd: 24, knee: 65, ankle: 80, twist: 0 },
  },
  blend: 0.065,
}
