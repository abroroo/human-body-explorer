/**
 * Renders the cue recipes of cues.ts with Web Audio. Works on any BaseAudioContext, so the same
 * code plays live (audio.ts) and renders offline for measurement (the design showcase).
 *
 * Master bus: cues → high-pass 45 Hz (no rumble) → low-pass 5.2 kHz (nothing sharp) → soft limiter
 * (a waveshaper: untouched below -22 dBFS, a smooth curve above it that never passes -18.5 dBFS) →
 * output. A waveshaper is used rather than a DynamicsCompressorNode, whose automatic make-up gain
 * would raise the level instead of capping it.
 */
import {
  CUES,
  noteHz,
  TIMBRE_FILTER,
  TIMBRE_HARMONICS,
  voiceLength,
  type CueRecipe,
  type Timbre,
  type Voice,
} from './cues'
import type { CueId } from '../shared/types'

/** The limiter's ceiling and where it starts to bend (dBFS). The craft bar: peaks below -18 dBFS. */
export const LIMITER = { ceilingDb: -18.5, kneeDb: -22 } as const

const dbToGain = (db: number) => 10 ** (db / 20)

/**
 * The limiter's transfer curve over inputs -1..1: identity up to the knee, then
 * knee + (ceiling - knee) * tanh(excess / (ceiling - knee)), which joins smoothly and never
 * reaches the ceiling. Odd-symmetric and monotonic.
 */
export function softLimitCurve(samples = 8192, ceilingDb: number = LIMITER.ceilingDb, kneeDb: number = LIMITER.kneeDb) {
  const ceiling = dbToGain(ceilingDb)
  const knee = dbToGain(kneeDb)
  const room = ceiling - knee
  const curve = new Float32Array(samples)
  for (let i = 0; i < samples; i++) {
    const x = (i / (samples - 1)) * 2 - 1
    const a = Math.abs(x)
    const y = a <= knee ? a : knee + room * Math.tanh((a - knee) / room)
    curve[i] = Math.sign(x) * y
  }
  return curve
}

/** The master bus: connect cue outputs to `input`. */
export interface MasterBus {
  input: AudioNode
}

export function buildMaster(ctx: BaseAudioContext, destination: AudioNode = ctx.destination): MasterBus {
  const input = ctx.createGain()
  const highpass = ctx.createBiquadFilter()
  highpass.type = 'highpass'
  highpass.frequency.value = 45
  highpass.Q.value = 0.7
  const lowpass = ctx.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.value = 5200
  lowpass.Q.value = 0.5
  const limiter = ctx.createWaveShaper()
  limiter.curve = softLimitCurve()
  limiter.oversample = '2x'
  input.connect(highpass)
  highpass.connect(lowpass)
  lowpass.connect(limiter)
  limiter.connect(destination)
  return { input }
}

// --- shared sources, one per context ---------------------------------------------------------

const waves = new WeakMap<BaseAudioContext, Partial<Record<Timbre, PeriodicWave>>>()
const noises = new WeakMap<BaseAudioContext, AudioBuffer>()

function waveFor(ctx: BaseAudioContext, timbre: Exclude<Timbre, 'air'>) {
  let byTimbre = waves.get(ctx)
  if (!byTimbre) waves.set(ctx, (byTimbre = {}))
  let wave = byTimbre[timbre]
  if (!wave) {
    const h = TIMBRE_HARMONICS[timbre]
    const real = new Float32Array(h.length + 1)
    const imag = new Float32Array(h.length + 1)
    h.forEach((a, i) => (imag[i + 1] = a))
    wave = byTimbre[timbre] = ctx.createPeriodicWave(real, imag)
  }
  return wave
}

/** Half a second of soft white noise, the same every time (seeded), shared by every breath. */
function noiseFor(ctx: BaseAudioContext) {
  let buffer = noises.get(ctx)
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.5), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let seed = 0x9e3779b9
    for (let i = 0; i < data.length; i++) {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      data[i] = (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1
    }
    noises.set(ctx, buffer)
  }
  return buffer
}

// --- voices ------------------------------------------------------------------------------------

/** Attack then exponential decay on a gain parameter. */
function envelope(param: AudioParam, start: number, v: Voice, peak: number) {
  param.setValueAtTime(0, start)
  param.linearRampToValueAtTime(peak, start + v.attack)
  param.setTargetAtTime(0, start + v.attack, v.decay)
}

/** Schedules one voice into `out`; returns its source node. */
function scheduleVoice(ctx: BaseAudioContext, out: AudioNode, v: Voice, start: number, degreeShift: number): AudioScheduledSourceNode {
  const end = start + voiceLength(v)
  const gain = ctx.createGain()
  envelope(gain.gain, start, v, dbToGain(v.level))
  gain.connect(out)

  if (v.timbre === 'air') {
    const src = ctx.createBufferSource()
    src.buffer = noiseFor(ctx)
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.Q.value = 1.2
    const [from, to] = v.band ?? [600, 1200]
    band.frequency.setValueAtTime(from, start)
    band.frequency.exponentialRampToValueAtTime(to, end)
    // band-passed noise is quieter than its source; bring the band's level back up to `level`
    const makeup = ctx.createGain()
    makeup.gain.value = 3
    src.connect(band)
    band.connect(makeup)
    makeup.connect(gain)
    src.start(start)
    src.stop(end)
    return src
  }

  const osc = ctx.createOscillator()
  osc.setPeriodicWave(waveFor(ctx, v.timbre))
  const hz = noteHz(v.degree + degreeShift)
  if (v.glide && v.glideTime) {
    osc.frequency.setValueAtTime(hz * 2 ** (v.glide / 12), start)
    osc.frequency.exponentialRampToValueAtTime(hz, start + v.glideTime)
  } else {
    osc.frequency.setValueAtTime(hz, start)
  }
  const lowpass = ctx.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.Q.value = 0.5
  const [from, to] = v.filter ?? TIMBRE_FILTER[v.timbre]
  lowpass.frequency.setValueAtTime(from, start)
  lowpass.frequency.setTargetAtTime(to, start + v.attack, Math.max(v.decay, 0.02))
  osc.connect(lowpass)
  lowpass.connect(gain)
  osc.start(start)
  osc.stop(end)
  return osc
}

export interface CueOptions {
  /** level, 0 to 1 (1 = as designed); never louder than designed */
  gain?: number
  /** 0 to 1: where in a sequence this cue sits; cues with `rise` climb the scale with it */
  progress?: number
  /**
   * The week the cue speaks about, for cues gated by a developmental fact (gates.ts); defaults to
   * the scene week. Rendering ignores it.
   */
  week?: number
}

/** A scheduled cue: its output (to fade it early), when it is silent, and the voice that ends last. */
export interface ScheduledCue {
  out: GainNode
  end: number
  /** fires `onended` when the cue is over; the caller then disconnects `out` */
  lastSource: AudioScheduledSourceNode
}

const clamp01 = (x: number | undefined, fallback: number) =>
  Math.min(1, Math.max(0, typeof x === 'number' && Number.isFinite(x) ? x : fallback))

/**
 * Schedules a cue at `when` (context time) into `bus`. Returns null for a silent request (gain 0)
 * or an empty recipe.
 */
export function scheduleCue(
  ctx: BaseAudioContext,
  bus: AudioNode,
  id: CueId,
  when: number,
  opts: CueOptions = {},
  recipe: CueRecipe = CUES[id],
): ScheduledCue | null {
  const gain = clamp01(opts.gain, 1)
  if (gain === 0 || recipe.voices.length === 0) return null
  const shift = Math.round(clamp01(opts.progress, 0) * (recipe.rise ?? 0))
  const out = ctx.createGain()
  out.gain.value = gain
  out.connect(bus)
  let end = -Infinity
  let lastSource: AudioScheduledSourceNode | null = null
  for (const v of recipe.voices) {
    const source = scheduleVoice(ctx, out, v, when + v.at, shift)
    const voiceEnd = when + v.at + voiceLength(v)
    if (voiceEnd > end) {
      end = voiceEnd
      lastSource = source
    }
  }
  return { out, end, lastSource: lastSource! }
}
