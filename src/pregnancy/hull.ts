/**
 * The body outline at each week. The model's skin mesh is one adult body that reads as male; it is
 * reshaped (once) into a woman's outline within the same soft stylisation, then given a belly that
 * covers the uterus of the week, and fuller breasts as pregnancy goes on.
 * Pure functions on position arrays; BodyHull.tsx blends two of these targets on the GPU.
 */
import { lerp, smoothstep } from './math'
import { eggCoords, eggPoint, newUterusShape, uterusShape, type UterusShape } from './uterus'

/** Weeks with their own hull shape; the shader blends the two around the scene week. */
export const HULL_WEEKS = [4, 8, 12, 16, 20, 24, 28, 32, 36, 40] as const

/** Reshaping of the outline (scene units), illustrative proportions. */
export const SHAPE = {
  /** shoulders brought in above this height */
  shoulders: { from: 1.2, to: 2.05, keep: 0.66, scale: 0.78 },
  waist: { y: -1.15, half: 0.8, keep: 0.74, scale: 0.78 },
  hips: { y: -3.15, half: 0.9, keep: 0.72, scale: 1.09 },
  neck: { from: 2.35, to: 3.05, scale: 0.93 },
  breasts: { x: 0.56, y: 0.66, rx: 0.32, ry: 0.3, size: 0.24, grow: 0.07 },
  /** front of the pubic area, smoothed (z at the top and its slope down) */
  mons: { top: -3.42, z: 0.64, slope: 0.55, half: 0.42 },
  /** skin and fat over the uterus, by direction (scene units) */
  belly: { side: 0.13, top: 0.15, bottom: 0.1, front: 0.13, blend: 0.3 },
}

const bump = (y: number, c: number, half: number) => {
  const t = Math.min(1, Math.abs(y - c) / half)
  return 1 - t * t * (3 - 2 * t)
}

/** A woman's non-pregnant outline from the model's skin (new array). */
export function feminize(src: Float32Array): Float32Array {
  const out = new Float32Array(src.length)
  const S = SHAPE
  for (let i = 0; i < src.length; i += 3) {
    let x = src[i], y = src[i + 1], z = src[i + 2]
    const ax = Math.abs(x), sx = Math.sign(x)
    // narrower shoulders
    const sh = smoothstep(S.shoulders.from, S.shoulders.to, y)
    if (ax > S.shoulders.keep) x = sx * (S.shoulders.keep + (ax - S.shoulders.keep) * lerp(1, S.shoulders.scale, sh))
    // a waist
    let a = Math.abs(x)
    const wb = bump(y, S.waist.y, S.waist.half)
    if (a > S.waist.keep) x = sx * (S.waist.keep + (a - S.waist.keep) * lerp(1, S.waist.scale, wb))
    // fuller hips
    a = Math.abs(x)
    const hb = bump(y, S.hips.y, S.hips.half)
    if (a > S.hips.keep) x = sx * (S.hips.keep + (a - S.hips.keep) * lerp(1, S.hips.scale, hb))
    // a slimmer neck
    const nb = smoothstep(S.neck.from, S.neck.from + 0.15, y) * (1 - smoothstep(S.neck.to - 0.15, S.neck.to, y))
    x *= lerp(1, S.neck.scale, nb)
    z = z * lerp(1, 0.97, nb)
    // a smooth front at the pubic area
    const m = S.mons
    if (y < m.top + 0.08 && z > 0.3) {
      const zt = m.z + (y - m.top) * m.slope
      const w = (1 - smoothstep(m.half * 0.6, m.half, Math.abs(x))) * smoothstep(m.top + 0.08, m.top - 0.05, y)
      if (z > zt) z = lerp(z, zt, w)
    }
    out[i] = x
    out[i + 1] = y
    out[i + 2] = z
  }
  return out
}

/** Breasts, growing a little through pregnancy (`progress` 0..1), on front-facing skin. */
function breasts(x: number, y: number, z: number, progress: number, out: Float32Array, o: number) {
  const B = SHAPE.breasts
  let dz = 0, dx = 0, dy = 0
  for (const side of [-1, 1]) {
    const u = (x - side * B.x) / B.rx
    // fuller below the centre: a gentle droop
    const v = (y - B.y) / (y < B.y ? B.ry * 1.15 : B.ry)
    const g = Math.exp(-(u * u + v * v) * 1.6)
    const size = B.size + B.grow * progress
    dz += size * g
    dx += side * size * 0.18 * g
    dy -= size * 0.12 * g
  }
  const front = smoothstep(0.55, 0.95, z)
  out[o] = x + dx * front
  out[o + 1] = y + dy * front
  out[o + 2] = z + dz * front
}

const q = new Float32Array(3)
const p = new Float32Array(3)

/** The inflated egg the skin must cover: the uterus plus the belly wall, in every direction. */
function bellyShape(week: number, out: UterusShape): UterusShape {
  uterusShape(week, out)
  const b = SHAPE.belly
  out.rx += b.side
  out.rTop += b.top
  out.rBot += b.bottom
  out.rz += b.front
  return out
}

const shapeScratch = newUterusShape()

/**
 * Skin positions at `week` from the feminised outline: everything inside the belly egg is pushed
 * out to its surface, with a smooth blend so the bump flows into the body. Writes into out.
 */
export function bellyTarget(fem: Float32Array, week: number, out: Float32Array): Float32Array {
  const u = bellyShape(week, shapeScratch)
  const k = SHAPE.belly.blend
  const progress = smoothstep(4, 40, week)
  for (let i = 0; i < fem.length; i += 3) {
    breasts(fem[i], fem[i + 1], fem[i + 2], progress, p, 0)
    let x = p[0], y = p[1], z = p[2]
    if (z > -0.4) {
      const s = eggCoords(u, x, y, z, q)
      if (s < 1 + k && s > 1e-4) {
        // smooth max of s and 1
        const h = Math.max(k - Math.abs(s - 1), 0) / k
        const s2 = Math.max(s, 1) + (h * h * k) / 4
        const f = s2 / s
        eggPoint(u, q[0] * f, q[1] * f, q[2] * f, p)
        // fade the push out toward the back so flanks round off rather than bulge
        const w = smoothstep(-0.4, 0.1, z)
        x = lerp(x, p[0], w)
        y = lerp(y, p[1], w)
        z = lerp(z, p[2], w)
      }
    }
    out[i] = x
    out[i + 1] = y
    out[i + 2] = z
  }
  return out
}

/** Index of the hull week at or below `week`, and the blend toward the next one. */
export function hullBracket(week: number): { i: number; t: number } {
  const W = HULL_WEEKS
  if (week <= W[0]) return { i: 0, t: 0 }
  for (let i = 0; i < W.length - 1; i++) if (week <= W[i + 1]) return { i, t: (week - W[i]) / (W[i + 1] - W[i]) }
  return { i: W.length - 2, t: 1 }
}

/**
 * Which outline the body shows (BodyHull.tsx), derived: the legacy explorer's original skin; a
 * woman's outline with a flat belly while week content is paused; or the pregnant outline of a week.
 */
export type HullShape = { kind: 'legacy' } | { kind: 'woman' } | { kind: 'pregnant'; week: number }

export function hullShape(explore: boolean, mode: 'pregnancy' | 'body', week: number): HullShape {
  if (explore) return { kind: 'legacy' }
  return mode === 'body' ? { kind: 'woman' } : { kind: 'pregnant', week }
}

/** The non-pregnant woman's outline: feminised, no belly, breasts at rest (new array). */
export function womanOutline(fem: Float32Array): Float32Array {
  const out = new Float32Array(fem.length)
  const p = new Float32Array(3)
  for (let i = 0; i < fem.length; i += 3) {
    breasts(fem[i], fem[i + 1], fem[i + 2], 0, p, 0)
    out[i] = p[0]
    out[i + 1] = p[1]
    out[i + 2] = p[2]
  }
  return out
}
