/**
 * The audio layer: short, soft, procedurally synthesised cues (Web Audio, no audio files; the
 * sounds are in cues.ts, the rendering in synth.ts). Owner: workstream F.
 *
 * Gating (the contract): silent until the first user gesture (browsers require it, and the product
 * must never make a sound uninvited), silent when the user turned feedback off, silent while the
 * page is hidden. Never throws.
 *
 * Calm by construction:
 * - One cue per user action: a cue that comes within ACTION_WINDOW of the previous one is dropped,
 *   unless it matters more (a higher `priority`), in which case it replaces it.
 * - On iOS the session is 'ambient': cues mix with the user's music or podcast instead of pausing
 *   it, and the ring/silent switch silences them.
 * - The context is suspended while the page is hidden and resumed by the next gesture if the OS
 *   interrupted it (a call, another app).
 *
 * State: the AudioContext's own state is the only audio state (running or not); nothing is
 * mirrored into a store. The on/off preference is useProfile().feedback. Kept here as engine
 * internals, never app state: the context and its master bus, the last cue (time, priority,
 * output node) for the one-cue-per-action rule, the end times of the cues still sounding, and
 * when each cue last started (the heartbeat's slow pace, gates.ts).
 */
import { useProfile } from '../shared/profile'
import type { CueId } from '../shared/types'
import { CUES } from './cues'
import { CUE_MIN_GAP, cueFitsWeek } from './gates'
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
/** when each cue last started (context clock), for the cues that must wait after themselves */
const lastStart: Partial<Record<CueId, number>> = {}

const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden'

/** On iOS (Safari 16.4+): mix with other audio and obey the silent switch. A no-op elsewhere. */
function preferAmbientSession() {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
  try {
    if (session && session.type !== 'ambient') session.type = 'ambient'
  } catch {
    /* read-only or unsupported: keep the default */
  }
}

function resume() {
  if (!ctx || ctx.state === 'running' || ctx.state === 'closed' || !visible()) return
  ctx.resume().catch(() => {
    /* not allowed yet: the next gesture tries again */
  })
}

function suspendWhileHidden() {
  if (!ctx || ctx.state !== 'running') return
  ctx.suspend().catch(() => {})
}

/** Installed once, with the context: later gestures heal an interrupted context. */
function watchLifecycle() {
  if (typeof document !== 'undefined')
    document.addEventListener('visibilitychange', () => (visible() ? resume() : suspendWhileHidden()))
  for (const type of ['pointerdown', 'keydown', 'touchend'] as const)
    window.addEventListener(type, resume, { capture: true, passive: true })
}

/**
 * Call from inside a user gesture handler (the shell does it on the first pointerdown or keydown).
 * Creates or resumes the context; safe to call again. After the first call, later gestures resume
 * the context by themselves.
 */
export function unlockAudio() {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return
  if (!ctx) {
    preferAmbientSession()
    try {
      ctx = new AudioContext({ latencyHint: 'interactive' })
      bus = buildMaster(ctx)
    } catch {
      ctx = null
      bus = null
      return
    }
    watchLifecycle()
  }
  resume()
}

export const audioRunning = () => ctx?.state === 'running'

/**
 * Plays a cue now if allowed; otherwise does nothing. Never throws.
 * `gain` (0 to 1) only ever lowers the designed level; `progress` (0 to 1) lets a cue with a rise
 * (the journey `stop`) climb the scale with the journey; `week` (default: the scene week) silences
 * a cue that stands for a fact not yet true at that week (the heartbeat, gates.ts).
 */
export function playCue(id: CueId, opts: CueOptions = {}) {
  if (!ctx || !bus || ctx.state !== 'running') return
  if (!useProfile.getState().feedback) return
  if (!visible()) return
  try {
    const recipe = CUES[id]
    if (!recipe || !cueFitsWeek(id, opts.week)) return
    const now = ctx.currentTime
    const gap = CUE_MIN_GAP[id]
    const prevStart = lastStart[id]
    if (gap !== undefined && prevStart !== undefined && now - prevStart < gap) return
    if (last && now - last.at < ACTION_WINDOW) {
      if (recipe.priority <= last.priority) return
      fadeOut(last.out, now)
    }
    ends = ends.filter((end) => end > now)
    if (ends.length >= MAX_VOICES) return
    const cue = scheduleCue(ctx, bus.input, id, now + LEAD, opts, recipe)
    if (!cue) return
    last = { at: now, priority: recipe.priority, out: cue.out }
    lastStart[id] = now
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
