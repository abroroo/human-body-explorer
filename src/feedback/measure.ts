/**
 * Renders a cue offline, through the same master bus as the live sound, and measures it: for the
 * design showcase and for reviewers, who cannot always listen. Development tool; the app never
 * imports it. Needs OfflineAudioContext (every current browser; not Node).
 */
import type { CueId } from '../shared/types'
import { buildMaster, scheduleCue, type CueOptions } from './synth'

export interface CueMeasure {
  /** highest sample, dBFS */
  peakDb: number
  /** RMS while audible, dBFS */
  rmsDb: number
  /** until the last sample above -70 dBFS, ms */
  audibleMs: number
  /** spectral centroid, Hz (where the energy sits) */
  centroidHz: number
  /**
   * Peak, dBFS, as a phone speaker would roughly give it back: the same render through a
   * 24 dB/octave high-pass at 300 Hz, a rough model of a small speaker's bass roll-off. An
   * estimate for comparing cues with each other, not a measurement of any phone.
   */
  smallSpeakerPeakDb: number
  /** RMS while audible through the same small-speaker model, dBFS (closer to loudness than the peak) */
  smallSpeakerRmsDb: number
}

/** The rough small-speaker model: two cascaded 12 dB/octave high-passes at 300 Hz. */
export const SMALL_SPEAKER = { cutoffHz: 300, stages: 2 } as const

const SAMPLE_RATE = 48000

/** In-place radix-2 FFT (length a power of two). */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j], re[i]]
      ;[im[i], im[j]] = [im[j], im[i]]
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const step = (-2 * Math.PI) / len
    for (let i = 0; i < n; i += len)
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(step * k), s = Math.sin(step * k)
        const a = i + k, b = a + len / 2
        const xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c
        re[b] = re[a] - xr
        im[b] = im[a] - xi
        re[a] += xr
        im[a] += xi
      }
  }
}

async function render(id: CueId, opts: CueOptions, smallSpeaker: boolean): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, Math.round(SAMPLE_RATE * 0.6), SAMPLE_RATE)
  let out: AudioNode = ctx.destination
  if (smallSpeaker)
    for (let i = 0; i < SMALL_SPEAKER.stages; i++) {
      const hp = ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = SMALL_SPEAKER.cutoffHz
      hp.Q.value = Math.SQRT1_2
      hp.connect(out)
      out = hp
    }
  scheduleCue(ctx, buildMaster(ctx, out).input, id, 0, opts)
  return (await ctx.startRendering()).getChannelData(0)
}

const peakOf = (data: Float32Array) => {
  let peak = 0
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]))
  return 20 * Math.log10(peak || 1e-9)
}

/** RMS over the audible part (down to -70 dBFS), dBFS. */
const rmsOf = (data: Float32Array) => {
  const floor = 10 ** (-70 / 20)
  let last = 0
  for (let i = 0; i < data.length; i++) if (Math.abs(data[i]) > floor) last = i
  let energy = 0
  for (let i = 0; i <= last; i++) energy += data[i] * data[i]
  return 10 * Math.log10(energy / (last + 1) || 1e-18)
}

export async function measureCue(id: CueId, opts: CueOptions = {}): Promise<CueMeasure> {
  const data = await render(id, opts, false)
  const small = await render(id, opts, true)

  let peak = 0
  let last = 0
  const floor = 10 ** (-70 / 20)
  for (let i = 0; i < data.length; i++) {
    const a = Math.abs(data[i])
    if (a > peak) peak = a
    if (a > floor) last = i
  }
  let energy = 0
  for (let i = 0; i <= last; i++) energy += data[i] * data[i]

  const n = 32768
  const re = new Float64Array(n), im = new Float64Array(n)
  for (let i = 0; i < Math.min(n, data.length); i++) re[i] = data[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / data.length))
  fft(re, im)
  let num = 0, den = 0
  for (let k = 1; k < n / 2; k++) {
    const p = re[k] * re[k] + im[k] * im[k]
    num += ((k * SAMPLE_RATE) / n) * p
    den += p
  }

  return {
    peakDb: 20 * Math.log10(peak || 1e-9),
    rmsDb: 10 * Math.log10(energy / (last + 1) || 1e-18),
    audibleMs: (last / SAMPLE_RATE) * 1000,
    centroidHz: den > 0 ? num / den : 0,
    smallSpeakerPeakDb: peakOf(small),
    smallSpeakerRmsDb: rmsOf(small),
  }
}
