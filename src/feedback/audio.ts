/**
 * The audio layer: short, soft, procedurally synthesised cues (Web Audio, no audio files; the
 * sounds are in cues.ts, the rendering in synth.ts). Owner: workstream F.
 *
 * Gating (the contract): silent until the first user gesture (browsers require it, and the product
 * must never make a sound uninvited), silent when the user turned feedback off, silent while the
 * page is hidden. Never throws.
 *
 * Calm by construction: one cue per user action. A cue that comes within ACTION_WINDOW of the
 * previous one is dropped, unless it matters more (a higher `priority`), in which case it replaces it.
 *
 * State: the AudioContext's own state is the only audio state (running or not); nothing is
 * mirrored into a store. The on/off preference is useProfile().feedback. Kept here as engine
 * internals, never app state: the context and its master bus, the last cue (time, priority,
 * output node) for the one-cue-per-action rule, and the end times of the cues still sounding.
 */
import { useProfile } from '../shared/profile'
import type { CueId } from '../shared/types'
import { CUES } from './cues'
import { buildMaster, scheduleCue, type CueOptions, type MasterBus } from './synth'

/** Two cues closer than this (s) count as one action. */
export const ACTION_WINDOW = 0.08
/** At most this many cues sound at once; more are dropped. */
const MAX_VOICES = 4
/** Scheduling lead (s), so the first render quantum never cuts an attack. */
const LEAD = 0.005

let ctx: AudioContext | null = null
let bus: MasterBus | null = null
let last: { at: number; priority: number; out: GainNode } | null = null
/** end times of the cues still sounding (by the context clock, so nothing can get stuck) */
let ends: number[] = []

const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden'

/**
 * Call from inside a user gesture handler (the shell does it once, on the first pointerdown or
 * keydown). Creates or resumes the context; safe to call again.
 */
export function unlockAudio() {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return
  if (!ctx) {
    try {
      ctx = new AudioContext({ latencyHint: 'interactive' })
      bus = buildMaster(ctx)
    } catch {
      ctx = null
      bus = null
      return
    }
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
}

export const audioRunning = () => ctx?.state === 'running'

/**
 * Plays a cue now if allowed; otherwise does nothing. Never throws.
 * `gain` (0 to 1) only ever lowers the designed level; `progress` (0 to 1) lets a cue with a rise
 * (the journey `stop`) climb the scale with the journey.
 */
export function playCue(id: CueId, opts: CueOptions = {}) {
  if (!ctx || !bus || ctx.state !== 'running') return
  if (!useProfile.getState().feedback) return
  if (!visible()) return
  try {
    const recipe = CUES[id]
    if (!recipe) return
    const now = ctx.currentTime
    if (last && now - last.at < ACTION_WINDOW) {
      if (recipe.priority <= last.priority) return
      fadeOut(last.out, now)
    }
    ends = ends.filter((end) => end > now)
    if (ends.length >= MAX_VOICES) return
    const cue = scheduleCue(ctx, bus.input, id, now + LEAD, opts, recipe)
    if (!cue) return
    last = { at: now, priority: recipe.priority, out: cue.out }
    ends.push(cue.end)
    cue.lastSource.onended = () => {
      try {
        cue.out.disconnect()
      } catch {
        /* already disconnected */
      }
    }
  } catch {
    /* a missing or failing cue must never break the app */
  }
}

/** A quick fade (about 15 ms) for a cue that a more important one replaces. */
function fadeOut(out: GainNode, now: number) {
  try {
    out.gain.cancelScheduledValues(now)
    out.gain.setValueAtTime(out.gain.value, now)
    out.gain.setTargetAtTime(0, now, 0.005)
  } catch {
    /* already gone */
  }
}
