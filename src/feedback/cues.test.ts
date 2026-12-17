import { describe, expect, it } from 'vitest'
import { CUE_IDS } from '../shared/types'
import { cueLength, cuePeakBound, CUES, noteHz, ROOT_HZ, SCALE, TIMBRE_FILTER, TIMBRE_HARMONICS, voiceEnvelope } from './cues'
import { LIMITER, softLimitCurve } from './synth'

const db = (g: number) => 20 * Math.log10(g)

describe('the cue set', () => {
  it('has a described recipe for every cue id', () => {
    for (const id of CUE_IDS) {
      expect(CUES[id].voices.length, id).toBeGreaterThan(0)
      expect(CUES[id].character.length, id).toBeGreaterThan(10)
    }
  })

  it('every cue is over in under 400 ms (craft bar)', () => {
    for (const id of CUE_IDS) expect(cueLength(CUES[id]), id).toBeLessThan(0.4)
  })

  it('every cue peaks at or below -20 dBFS even if all its voices lined up', () => {
    for (const id of CUE_IDS) expect(cuePeakBound(CUES[id]), id).toBeLessThanOrEqual(-20)
  })

  it('the quiet cues stay quiet and the ending is the fullest', () => {
    const peak = (id: keyof typeof CUES) => cuePeakBound(CUES[id])
    expect(peak('detent')).toBeLessThan(peak('tap'))
    expect(peak('tap')).toBeLessThan(peak('pick'))
    for (const id of CUE_IDS) if (id !== 'arrive') expect(CUES[id].priority, id).toBeLessThan(CUES.arrive.priority)
  })

  it('every pitch is a step of the one scale, in a calm register', () => {
    for (const id of CUE_IDS) {
      const r = CUES[id]
      for (const v of r.voices) {
        if (v.timbre === 'air') continue
        expect(Number.isInteger(v.degree), id).toBe(true)
        for (const shift of [0, r.rise ?? 0]) {
          const hz = noteHz(v.degree + shift)
          if (v.timbre === 'felt') {
            expect(hz, id).toBeGreaterThanOrEqual(150)
            expect(hz, id).toBeLessThanOrEqual(700)
          } else {
            expect(hz, id).toBeLessThanOrEqual(120)
          }
        }
      }
    }
  })

  it('nothing is sharp: soft attacks, small glides, filtered tops', () => {
    for (const id of CUE_IDS)
      for (const v of CUES[id].voices) {
        expect(v.attack, id).toBeGreaterThanOrEqual(0.003)
        expect(Math.abs(v.glide ?? 0), id).toBeLessThanOrEqual(5)
        for (const hz of v.filter ?? []) expect(hz, id).toBeLessThanOrEqual(3000)
        for (const hz of v.band ?? []) expect(hz, id).toBeLessThanOrEqual(2000)
      }
  })

  it('the heartbeat carries most of its tone between 150 and 400 Hz, where a phone speaker plays', () => {
    for (const v of CUES.heartbeat.voices) {
      expect(v.timbre).toBe('thump')
      const f0 = noteHz(v.degree)
      const [open] = v.filter ?? TIMBRE_FILTER.thump
      const h = TIMBRE_HARMONICS.thump
      const total = h.reduce((a, b) => a + b, 0)
      const carried = h.reduce((a, amp, i) => {
        const hz = f0 * (i + 1)
        return hz >= 150 && hz <= 400 && hz < open ? a + amp : a
      }, 0)
      expect(carried / total).toBeGreaterThanOrEqual(0.35)
      expect(open).toBeGreaterThanOrEqual(400)
    }
  })

  it('no cue is a beep train: at most two voices share a pitch', () => {
    for (const id of CUE_IDS) {
      const count = new Map<number, number>()
      for (const v of CUES[id].voices) if (v.timbre !== 'air') count.set(v.degree, (count.get(v.degree) ?? 0) + 1)
      for (const n of count.values()) expect(n, id).toBeLessThanOrEqual(2)
    }
  })

  it('maps scale steps to the right notes', () => {
    expect(SCALE).toEqual([0, 2, 4, 7, 9])
    expect(noteHz(0)).toBeCloseTo(ROOT_HZ, 6)
    expect(noteHz(2)).toBeCloseTo(440, 1) // A4
    expect(noteHz(5)).toBeCloseTo(2 * ROOT_HZ, 6) // F5
    expect(noteHz(-5)).toBeCloseTo(ROOT_HZ / 2, 6) // F3
    expect(noteHz(-12)).toBeCloseTo(65.41, 1) // C2
  })

  it('envelopes rise, peak at the level and die away', () => {
    const v = CUES.pick.voices[0]
    expect(voiceEnvelope(v, 0)).toBe(0)
    expect(db(voiceEnvelope(v, v.at + v.attack))).toBeCloseTo(v.level, 6)
    expect(voiceEnvelope(v, 1)).toBe(0)
  })
})

describe('the master limiter', () => {
  const curve = softLimitCurve(8193)
  const at = (x: number) => curve[Math.round(((x + 1) / 2) * (curve.length - 1))]

  it('leaves quiet signals untouched and never passes the ceiling', () => {
    expect(at(0)).toBeCloseTo(0, 6)
    expect(at(0.05)).toBeCloseTo(0.05, 3) // -26 dBFS, below the knee
    let max = 0
    for (const y of curve) max = Math.max(max, Math.abs(y))
    expect(db(max)).toBeLessThanOrEqual(LIMITER.ceilingDb + 1e-6)
  })

  it('is monotonic and symmetric', () => {
    for (let i = 1; i < curve.length; i++) expect(curve[i]).toBeGreaterThanOrEqual(curve[i - 1])
    for (let i = 0; i < curve.length; i++) expect(curve[i]).toBeCloseTo(-curve[curve.length - 1 - i], 6)
  })
})
