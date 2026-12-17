/**
 * The sound set, as data: one recipe per CueId, rendered by synth.ts with Web Audio (no files).
 *
 * One tonal family: every pitched voice is a step of the F major pentatonic scale (F G A C D), so
 * any two cues sound well together, and they share one soft "felt mallet" timbre. Calm by design,
 * for anxious first-time parents: low-mid register (175 to 590 Hz), soft attacks, short
 * exponential tails, everything under 400 ms and at least 20 dB below full scale. Nothing here is
 * a pure beep, a repeated tone or a rising alarm-like call, so no cue can be mistaken for an alert
 * or a medical monitor. The heartbeat is a muffled thud pair, not a beep, and plays once.
 *
 * Pure data and pure helpers; tests check the rules above (feedback.test.ts).
 */
import type { CueId } from '../shared/types'

/** F4, the root of the scale. */
export const ROOT_HZ = 349.228
/** Major pentatonic steps, in semitones from the root. */
export const SCALE = [0, 2, 4, 7, 9] as const

/** Frequency of a scale step: 0 = F4, 1 = G4, 2 = A4, 3 = C5, 4 = D5, 5 = F5, -1 = D4, -5 = F3. */
export function noteHz(degree: number, semitones = 0) {
  const octave = Math.floor(degree / SCALE.length)
  const step = SCALE[degree - octave * SCALE.length]
  return ROOT_HZ * 2 ** ((12 * octave + step + semitones) / 12)
}

/**
 * felt: the family's voice, a sine with a few quiet harmonics, low-passed, like a felt mallet on a
 * wooden bar. thump: a low, muffled thud with soft overtones, for the heartbeat. air: band-passed soft noise, a breath.
 */
export type Timbre = 'felt' | 'thump' | 'air'

export interface Voice {
  timbre: Timbre
  /** start, seconds after the cue starts */
  at: number
  /** pitch as a scale step (see noteHz); ignored by 'air' */
  degree: number
  /** peak level in dBFS, before the master limiter */
  level: number
  /** seconds from silence to the peak (a linear rise; at least 3 ms, so it never clicks) */
  attack: number
  /** time constant of the exponential decay after the peak (s); the voice ends 60 dB down */
  decay: number
  /** start this many semitones away and glide onto the note (a knock, a lift) */
  glide?: number
  /** seconds the glide takes */
  glideTime?: number
  /** low-pass cutoff (Hz) at the start and where it settles: [from, to]; falling = mellowing */
  filter?: readonly [number, number]
  /** 'air' only: band centre (Hz) at the start and at the end */
  band?: readonly [number, number]
}

export interface CueRecipe {
  voices: readonly Voice[]
  /** when two cues come within one action window, the higher priority wins */
  priority: number
  /** scale steps a cue may rise with `progress` (journey stops climb gently towards the baby) */
  rise?: number
  /** what it should sound like, for the showcase and reviewers (not user-facing) */
  character: string
}

/** Default low-pass of each timbre, [from, to] in Hz. */
export const TIMBRE_FILTER: Record<Timbre, readonly [number, number]> = {
  felt: [2600, 900],
  thump: [900, 320],
  air: [8000, 8000],
}

/**
 * Relative amplitudes of the harmonics (1st, 2nd, ...) of the pitched timbres (a PeriodicWave).
 * The thump's fundamentals (65 and 87 Hz) are below what a phone speaker reproduces, so it carries
 * soft overtones up to its 6th harmonic (about 150 to 520 Hz), and its low-pass opens at 900 Hz
 * then closes to 320 Hz: a small speaker hears the thud, a headphone still hears it as low and
 * muffled.
 */
export const TIMBRE_HARMONICS: Record<Exclude<Timbre, 'air'>, readonly number[]> = {
  felt: [1, 0.22, 0.06, 0.02],
  thump: [1, 0.7, 0.55, 0.42, 0.3, 0.2],
}

/** A decaying voice is silent once it is 60 dB down: 6.9 time constants. */
export const SILENT_AFTER = Math.log(1000)

const felt = (v: Omit<Voice, 'timbre'>): Voice => ({ timbre: 'felt', ...v })

export const CUES: Record<CueId, CueRecipe> = {
  tap: {
    priority: 1,
    character: 'a soft wooden touch: one short C5 that drops onto its note, felt more than heard',
    voices: [felt({ at: 0, degree: 3, level: -29, attack: 0.004, decay: 0.022, glide: 2, glideTime: 0.03, filter: [2200, 800] })],
  },
  detent: {
    priority: 0,
    character: 'a tiny notch: a very short, very quiet D5 tick as the week drag passes a key week',
    voices: [felt({ at: 0, degree: 4, level: -31, attack: 0.003, decay: 0.011, glide: 1, glideTime: 0.015, filter: [2000, 900] })],
  },
  stop: {
    priority: 2,
    rise: 4,
    character: 'the journey settles at a stop: a rounded F4 that climbs the scale gently stop by stop',
    voices: [felt({ at: 0, degree: 0, level: -29, attack: 0.012, decay: 0.05, filter: [1800, 700] })],
  },
  open: {
    priority: 3,
    character: 'a breath in: F4 then A4 with a filter that opens, over a faint rising breath',
    voices: [
      felt({ at: 0, degree: 0, level: -31, attack: 0.02, decay: 0.045, filter: [700, 2200] }),
      felt({ at: 0.03, degree: 2, level: -30, attack: 0.02, decay: 0.045, filter: [700, 2200] }),
      { timbre: 'air', at: 0, degree: 0, level: -42, attack: 0.05, decay: 0.04, band: [500, 1400] },
    ],
  },
  close: {
    priority: 3,
    character: 'a breath out, quicker than the breath in: A4 then F4 with a filter that closes',
    voices: [
      felt({ at: 0, degree: 2, level: -31, attack: 0.012, decay: 0.035, filter: [1800, 550] }),
      felt({ at: 0.025, degree: 0, level: -32, attack: 0.012, decay: 0.035, filter: [1800, 550] }),
      { timbre: 'air', at: 0, degree: 0, level: -44, attack: 0.03, decay: 0.03, band: [1200, 450] },
    ],
  },
  pick: {
    priority: 4,
    character: 'a warm pluck for choosing a food or a substance: F4 and the fifth above, a breath apart',
    voices: [
      felt({ at: 0, degree: 0, level: -28, attack: 0.006, decay: 0.045 }),
      felt({ at: 0.05, degree: 3, level: -27, attack: 0.006, decay: 0.045 }),
    ],
  },
  arrive: {
    priority: 6,
    character: 'the meal reaches the baby: a soft, slow-strummed F major chord from F3, warm and low',
    voices: [
      felt({ at: 0, degree: -5, level: -32, attack: 0.025, decay: 0.04, filter: [1400, 600] }),
      felt({ at: 0.025, degree: 0, level: -31, attack: 0.025, decay: 0.04 }),
      felt({ at: 0.05, degree: 2, level: -31, attack: 0.025, decay: 0.04 }),
      felt({ at: 0.08, degree: 3, level: -32, attack: 0.025, decay: 0.04 }),
    ],
  },
  heartbeat: {
    priority: 5,
    character:
      'one muffled heartbeat, an illustration: a low thud (C2) and a softer second (F2), with soft overtones a phone speaker can carry; no beep',
    voices: [
      { timbre: 'thump', at: 0, degree: -12, level: -23, attack: 0.008, decay: 0.05, glide: 5, glideTime: 0.06 },
      { timbre: 'thump', at: 0.16, degree: -10, level: -27, attack: 0.008, decay: 0.032, glide: 4, glideTime: 0.05, filter: [800, 300] },
    ],
  },
  cross: {
    priority: 4,
    character: 'passing through the gate: a soft breath that lifts, then a gentle C5 on the far side',
    voices: [
      { timbre: 'air', at: 0, degree: 0, level: -38, attack: 0.07, decay: 0.04, band: [450, 1500] },
      felt({ at: 0.11, degree: 3, level: -31, attack: 0.012, decay: 0.035, glide: -3, glideTime: 0.06, filter: [2000, 800] }),
    ],
  },
  bounce: {
    priority: 4,
    character: 'bouncing off, friendly not wrong: a soft G4 bump and a smaller rebound',
    voices: [
      felt({ at: 0, degree: 1, level: -30, attack: 0.005, decay: 0.03, glide: 3, glideTime: 0.025, filter: [1600, 700] }),
      felt({ at: 0.09, degree: 1, level: -38, attack: 0.004, decay: 0.02, glide: 2, glideTime: 0.02, filter: [1400, 700] }),
    ],
  },
}

/** Seconds from the voice's start until it is silent. */
export const voiceLength = (v: Voice) => v.attack + SILENT_AFTER * v.decay

/** Seconds from the cue's start until its last voice is silent. */
export const cueLength = (r: CueRecipe) => Math.max(...r.voices.map((v) => v.at + voiceLength(v)))

/** A voice's envelope (linear amplitude, 0 to its peak) at `t` seconds after the cue starts. */
export function voiceEnvelope(v: Voice, t: number) {
  const peak = 10 ** (v.level / 20)
  const s = t - v.at
  if (s <= 0 || s >= voiceLength(v)) return 0
  if (s < v.attack) return (peak * s) / v.attack
  return peak * Math.exp(-(s - v.attack) / v.decay)
}

/**
 * The loudest the cue can get, in dBFS: the sum of its voices' envelopes at the worst moment, as if
 * every voice peaked in phase (real peaks are lower). Kept at or below -20 dBFS, so the limiter
 * (ceiling -18.5 dBFS) only ever catches the unexpected.
 */
export function cuePeakBound(r: CueRecipe) {
  let max = 0
  const end = cueLength(r)
  for (let t = 0; t <= end; t += 0.0005) {
    let sum = 0
    for (const v of r.voices) sum += voiceEnvelope(v, t)
    max = Math.max(max, sum)
  }
  return 20 * Math.log10(max)
}
